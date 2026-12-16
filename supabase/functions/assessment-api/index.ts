// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildExperienceHandoff } from "../_shared/experience-handoff.ts";
import { resolveNotificationRecipient, notificationIdempotencyKey } from "../_shared/notification-recipient.ts";
import { buildInternalNotificationEmail } from "./internal-email.ts";
import { calculateExecutiveResult, EXECUTIVE_METHODOLOGY, isExecutiveAnswers } from "../_shared/executive-model.ts";

/* =========================================================
   CONFIGURAÇÃO
========================================================= */

const DEFAULT_ALLOWED_ORIGINS = [
  "https://concierge-security-assessment.pages.dev",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

const MAX_REQUEST_BYTES =
  220_000;

const MAX_ANSWERS_BYTES =
  160_000;

const MAX_RESULT_BYTES =
  100_000;

const MAX_INTERNAL_TOKEN_LENGTH =
  2_048;

function getAllowedOrigins(): Set<string> {
  const configured =
    (
      Deno.env.get(
        "ASSESSMENT_ALLOWED_ORIGINS",
      ) || ""
    )
      .split(",")
      .map(
        (value) =>
          value.trim(),
      )
      .filter(Boolean);

  return new Set([
    ...DEFAULT_ALLOWED_ORIGINS,
    ...configured,
  ]);
}

function getCorsHeaders(
  req?: Request,
): Record<string, string> {
  const origin =
    req?.headers.get(
      "origin",
    ) || "";

  const allowed =
    getAllowedOrigins();

  const allowOrigin =
    allowed.has(origin)
      ? origin
      : DEFAULT_ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin":
      allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods":
      "POST, OPTIONS",
    "Access-Control-Max-Age":
      "86400",
    "Vary":
      "Origin",
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  req?: Request,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options":
        "nosniff",
      "Referrer-Policy":
        "no-referrer",
    },
  });
}

function withRequestHeaders(
  response: Response,
  req: Request,
): Response {
  const headers =
    new Headers(
      response.headers,
    );

  const cors =
    getCorsHeaders(
      req,
    );

  for (
    const [
      key,
      value,
    ] of Object.entries(
      cors,
    )
  ) {
    headers.set(
      key,
      value,
    );
  }

  headers.set(
    "Cache-Control",
    "no-store",
  );

  headers.set(
    "X-Content-Type-Options",
    "nosniff",
  );

  headers.set(
    "Referrer-Policy",
    "no-referrer",
  );

  return new Response(
    response.body,
    {
      status:
        response.status,
      statusText:
        response.statusText,
      headers,
    },
  );
}

function utf8Size(
  value: unknown,
): number {
  try {
    return new TextEncoder()
      .encode(
        JSON.stringify(value),
      )
      .byteLength;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function isUuid(
  value: unknown,
): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function isSafeToken(
  value: unknown,
  maxLength = 512,
): value is string {
  return (
    typeof value === "string" &&
    value.length >= 16 &&
    value.length <= maxLength &&
    /^[A-Za-z0-9._~-]+$/.test(
      value,
    )
  );
}

function clampText(
  value: unknown,
  maxLength: number,
): string | null {
  if (
    typeof value !== "string"
  ) {
    return null;
  }

  const trimmed =
    value.trim();

  if (!trimmed) {
    return null;
  }

  return trimmed.slice(
    0,
    maxLength,
  );
}

function truncateForLog(
  value: unknown,
  maxLength = 1_500,
): string {
  const text =
    value instanceof Error
      ? value.message
      : typeof value === "string"
        ? value
        : (() => {
            try {
              return JSON.stringify(
                value,
              );
            } catch {
              return "Erro não serializável";
            }
          })();

  return text.slice(
    0,
    maxLength,
  );
}

function validateCommonPayload(
  payload: RequestPayload,
): string | null {
  if (
    !payload ||
    typeof payload !==
      "object"
  ) {
    return "Requisição inválida.";
  }

  if (
    !(
      "action" in payload
    ) ||
    typeof payload.action !==
      "string"
  ) {
    return "Ação não informada.";
  }

  return null;
}

function validateCreatePayload(
  payload: CreatePayload,
): string | null {
  if (
    payload.ref !== undefined &&
    payload.ref !== null &&
    (
      typeof payload.ref !==
        "string" ||
      payload.ref.length > 80
    )
  ) {
    return "Referência inválida.";
  }

  if (
    payload.source !== undefined &&
    payload.source !== null &&
    (
      typeof payload.source !==
        "string" ||
      payload.source.length > 120
    )
  ) {
    return "Origem inválida.";
  }

  if (
    payload.privacyNoticeVersion !==
      undefined &&
    payload.privacyNoticeVersion !==
      null &&
    (
      typeof payload
        .privacyNoticeVersion !==
        "string" ||
      payload
        .privacyNoticeVersion
        .length > 80
    )
  ) {
    return "Versão do aviso de privacidade inválida.";
  }

  if (
    payload.consentAt !==
      undefined &&
    payload.consentAt !==
      null &&
    (
      typeof payload.consentAt !==
        "string" ||
      Number.isNaN(
        Date.parse(
          payload.consentAt,
        ),
      )
    )
  ) {
    return "Data de consentimento inválida.";
  }

  return null;
}

function validateSavePayload(
  payload: SavePayload,
): string | null {
  if (
    !isUuid(
      payload.assessmentId,
    )
  ) {
    return "Assessment inválido.";
  }

  if (
    !isSafeToken(
      payload.publicToken,
      512,
    )
  ) {
    return "Token inválido.";
  }

  if (
    !payload.answers ||
    typeof payload.answers !==
      "object" ||
    Array.isArray(
      payload.answers,
    )
  ) {
    return "Formato de respostas inválido.";
  }

  if (
    utf8Size(
      payload.answers,
    ) >
    MAX_ANSWERS_BYTES
  ) {
    return "As respostas excedem o tamanho permitido.";
  }

  if (
    payload.currentStep !==
      undefined &&
    (
      typeof payload.currentStep !==
        "number" ||
      !Number.isFinite(
        payload.currentStep,
      ) ||
      payload.currentStep < 0 ||
      payload.currentStep > 10
    )
  ) {
    return "Etapa inválida.";
  }

  if (
    payload.methodologyVersion !==
      undefined &&
    payload.methodologyVersion !==
      null &&
    (
      typeof payload
        .methodologyVersion !==
        "string" ||
      payload
        .methodologyVersion
        .length > 80
    )
  ) {
    return "Versão de metodologia inválida.";
  }

  return null;
}

function validateCompletePayload(
  payload: CompletePayload,
): string | null {
  // Only the authenticated completed branch may retry without a body.
  if(payload.answers===undefined && payload.result===undefined){
    return isUuid(payload.assessmentId)&&isSafeToken(payload.publicToken,512)?null:"Sessão inválida.";
  }
  const saveError =
    validateSavePayload({
      action:
        "save",
      assessmentId:
        payload.assessmentId,
      publicToken:
        payload.publicToken,
      answers:
        payload.answers,
      methodologyVersion:
        typeof payload.result
          ?.methodologyVersion ===
          "string"
          ? payload.result
              .methodologyVersion
          : undefined,
    });

  if (saveError) {
    return saveError;
  }

  if (
    !payload.result ||
    typeof payload.result !==
      "object" ||
    Array.isArray(
      payload.result,
    )
  ) {
    return "Resultado do diagnóstico ausente.";
  }

  if (
    utf8Size(
      payload.result,
    ) >
    MAX_RESULT_BYTES
  ) {
    return "O resultado excede o tamanho permitido.";
  }

  return null;
}

function validateInternalReportPayload(
  payload: InternalReportPayload,
): string | null {
  if (
    !isSafeToken(
      payload.token,
      MAX_INTERNAL_TOKEN_LENGTH,
    )
  ) {
    return "Link interno inválido.";
  }

  return null;
}

function getAdminKey(): string {
  const newSecretKeys =
    Deno.env.get("SUPABASE_SECRET_KEYS");

  if (newSecretKeys) {
    try {
      const parsed =
        JSON.parse(newSecretKeys);

      if (parsed.default) {
        return parsed.default;
      }
    } catch {
      console.error(
        "Falha ao interpretar SUPABASE_SECRET_KEYS.",
      );
    }
  }

  const legacyServiceRole =
    Deno.env.get(
      "SUPABASE_SERVICE_ROLE_KEY",
    );

  if (legacyServiceRole) {
    return legacyServiceRole;
  }

  throw new Error(
    "Nenhuma chave administrativa do Supabase disponível.",
  );
}

const supabaseUrl =
  Deno.env.get("SUPABASE_URL");

if (!supabaseUrl) {
  throw new Error(
    "SUPABASE_URL não disponível.",
  );
}

const supabaseAdmin =
  createClient(
    supabaseUrl,
    getAdminKey(),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );

/* =========================================================
   TIPOS
========================================================= */

interface CreatePayload {
  action: "create";
  ref?: string | null;
  source?: string | null;
  privacyNoticeVersion?: string | null;
  consentAt?: string | null;
}

interface SavePayload {
  action: "save";
  assessmentId: string;
  publicToken: string;
  answers: Record<string, unknown>;
  currentStep?: number;
  methodologyVersion?: string | null;
}

interface InternalReportPayload {
  action: "internal_report" | "internal_briefing";
  token: string;
}

interface CompletePayload {
  action: "complete";
  assessmentId: string;
  publicToken: string;
  answers: Record<string, unknown>;

  result: {
    overallScore?: number | null;
    networkScore?: number | null;
    endpointScore?: number | null;
    continuityScore?: number | null;
    identityScore?: number | null;
    coveragePercent?: number | null;
    priorityDomain?: string | null;
    methodologyVersion?: string | null;
    findings?: unknown[];
    [key: string]: unknown;
  };
}

interface ReportContactPayload { action:"report_contact";token?:string;assessmentId?:string;publicToken?:string }

type RequestPayload =
  | ReportContactPayload
  | CreatePayload
  | SavePayload
  | CompletePayload
  | InternalReportPayload;

/* =========================================================
   HELPERS
========================================================= */

function getString(
  object: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = object[key];

    if (
      typeof value === "string" &&
      value.trim() !== ""
    ) {
      return value.trim();
    }
  }

  return null;
}

function getNumber(
  object: Record<string, unknown>,
  keys: string[],
): number | null {
  for (const key of keys) {
    const value = object[key];

    if (
      typeof value === "number" &&
      Number.isFinite(value)
    ) {
      return value;
    }

    if (
      typeof value === "string" &&
      value.trim() !== "" &&
      Number.isFinite(Number(value))
    ) {
      return Number(value);
    }
  }

  return null;
}

function getObject(
  value: unknown,
): Record<string, unknown> {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as Record<
      string,
      unknown
    >;
  }

  return {};
}

function getSector(
  object: Record<string, unknown>,
): string | null {
  const sector =
    getString(object, [
      "sector",
      "companySector",
      "company_sector",
      "setor",
    ]);

  if (
    sector?.trim().toLowerCase() ===
    "outros"
  ) {
    return (
      getString(object, [
        "sectorOther",
        "sector_other",
      ]) || "Outros"
    );
  }

  return sector;
}

function escapeHtml(
  value: unknown,
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return "";
  }

  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function displayValue(
  value: unknown,
  fallback = "Não informado",
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return fallback;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return fallback;
    }

    return value.join(", ");
  }

  return String(value);
}

function displayNumber(
  value: unknown,
  suffix = "",
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Não informado";
  }

  const numberValue =
    Number(value);

  if (
    !Number.isFinite(numberValue)
  ) {
    return displayValue(value);
  }

  return `${numberValue}${suffix}`;
}

/* =========================================================
   TRADUÇÕES
========================================================= */

const genericLabels: Record<
  string,
  string
> = {
  light: "Leve",
  medium: "Médio",
  high: "Alto",

  none: "Nenhum",
  isp: "Equipamento da operadora",
  router:
    "Roteador / firewall tradicional",
  utm: "UTM",
  ngfw: "NGFW",
  managed_ngfw:
    "NGFW gerenciado",

  unknown:
    "Não sei informar",

  yes: "Sim",
  no: "Não",
  partial: "Parcialmente",

  reactive_it:
    "A TI verifica quando aparece um problema",

  outsourced_it:
    "Empresa terceirizada acompanha",

  security_team:
    "Equipe especializada de segurança",

  soc:
    "Acompanhamento contínuo / SOC",

  basic_av:
    "Antivírus básico",

  business_av:
    "Antivírus corporativo",

  edr:
    "EDR / XDR",

  managed_edr:
    "EDR / XDR gerenciado",

  manual:
    "Backup manual",

  automated_local:
    "Backup local automatizado",

  cloud:
    "Backup em nuvem",

  multi_copy:
    "Múltiplas cópias",

  managed:
    "Gerenciado",

  internal:
    "Equipe interna",

  outsourced:
    "Empresa terceirizada",

  shared:
    "Equipe interna + terceirizada",

  unmanaged:
    "Sem responsável definido",

  nobody:
    "Ninguém claramente responsável",

  periodic:
    "Relatórios / acompanhamento periódico",

  on_demand:
    "Apenas quando solicitado",

  incident_only:
    "Principalmente quando ocorre problema",

  managed_soc:
    "Equipe especializada acompanha e responde",

  individual:
    "Administrada individualmente em cada computador",

  central_internal:
    "Painel central pela equipe de TI",

  central_partner:
    "Painel central por empresa terceirizada",

  dedicated:
    "Há pessoa ou equipe com foco dedicado em segurança",

  scheduled:
    "A TI reserva tempo regularmente para segurança",

  generalist_overloaded:
    "A mesma equipe acumula suporte, infraestrutura e segurança",

  managed_support:
    "Um fornecedor especializado apoia ou opera a segurança",

  managed_24x7:
    "Há equipe ou serviço com cobertura 24x7",

  on_call:
    "Há alguém de sobreaviso",

  ad_hoc:
    "Tentamos localizar alguém quando necessário",

  business_hours:
    "Normalmente seria tratado no próximo expediente",

  controlled:
    "Existem ferramentas permitidas e regras claras sobre dados",

  open:
    "Uso livre, sem regra definida",

  not_used:
    "A empresa não utiliza IA generativa no trabalho",

  defined_team:
    "Responsável ou equipe definida",

  alerts_only:
    "Alertas vistos quando necessário",

  immutable:
    "Cópia protegida contra alteração",

  isolated:
    "Cópia separada ou offline",

  separate_account:
    "Administração separada",

  same_environment:
    "Mesmo ambiente ou credenciais",

  corporate_central:
    "Dados corporativos centralizados",

  mixed:
    "Dados distribuídos entre vários locais",

  endpoints:
    "Principalmente nos computadores",

  personal_cloud:
    "Contas pessoais ou locais não gerenciados",

  saas_only:
    "Principalmente em sistemas na nuvem",

  advanced:
    "Proteção avançada",

  standard:
    "Proteção adicional",

  basic:
    "Proteção básica",

  continuous:
    "Acompanhamento contínuo",

  occasional:
    "Verificação ocasional",

  reactive:
    "Somente quando aparece problema",

  formal:
    "Processo definido",

  informal:
    "Processo informal",

  "4h":
    "Até 4 horas",

  "8h":
    "Até 8 horas",

  "1d":
    "Até 1 dia",

  "2d":
    "Até 2 dias",

  more:
    "Mais de 2 dias",
};

function translate(
  value: unknown,
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Não informado";
  }

  const key =
    String(value);

  return (
    genericLabels[key] ||
    key
  );
}

function translateFirewallManagement(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    internal:
      "Equipe interna",

    outsourced:
      "Empresa terceirizada",

    shared:
      "Equipe interna + terceirizada",

    isp:
      "Operadora",

    unmanaged:
      "Sem responsável definido",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateFirewallReporting(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    periodic:
      "Relatórios ou acompanhamento periódico",

    on_demand:
      "Apenas quando solicitado",

    incident_only:
      "Normalmente só quando ocorre problema",

    none:
      "Não recebe acompanhamento",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateMonitoring24x7(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    yes:
      "Sim",

    partial:
      "Apenas em alguns horários",

    no:
      "Não",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateEndpointResponse(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    managed_soc:
      "Equipe especializada acompanha e responde",

    defined_team:
      "Responsável ou equipe definida",

    alerts_only:
      "Alertas vistos quando necessário",

    none:
      "Sem acompanhamento dos alertas",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateInventory(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    managed:
      "Atualizado e gerenciado",

    partial:
      "Existe, mas pode estar incompleto",

    informal:
      "Controle informal",

    none:
      "Não existe inventário",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateVulnerability(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    continuous:
      "Acompanhamento contínuo",

    regular:
      "Verificação periódica",

    occasional:
      "Verificação ocasional",

    reactive:
      "Somente quando aparece problema",

    none:
      "Não existe processo",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateBackupResponsibility(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    internal:
      "Equipe interna",

    outsourced:
      "Empresa terceirizada",

    shared:
      "Equipe interna + terceirizada",

    nobody:
      "Ninguém claramente responsável",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateDataLocation(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    corporate_central:
      "Dados corporativos centralizados",

    mixed:
      "Dados distribuídos entre vários locais",

    endpoints:
      "Principalmente nos computadores",

    personal_cloud:
      "Contas pessoais ou locais não gerenciados",

    saas_only:
      "Principalmente em sistemas na nuvem",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateBackupIsolation(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    immutable:
      "Cópia protegida contra alteração",

    isolated:
      "Cópia separada ou offline",

    separate_account:
      "Administração separada",

    same_environment:
      "Mesmo ambiente ou credenciais",

    none:
      "Sem cópia separada",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateRestoreTests(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    regular:
      "Testes periódicos",

    once:
      "Já foi testado alguma vez",

    never:
      "Nunca foi testado",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateOperationalImpact(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    low:
      "Operação continua quase normalmente",

    partial:
      "Parte da empresa ficaria parada",

    major:
      "A maior parte da empresa ficaria parada",

    halt:
      "A operação praticamente pararia",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

function translateEndpointLevel(
  value: unknown,
): string {
  const labels: Record<
    string,
    string
  > = {
    none:
      "Sem proteção padronizada",

    basic_av:
      "Antivírus básico",

    business_av:
      "Antivírus corporativo",

    edr:
      "EDR / XDR",

    managed_edr:
      "EDR / XDR gerenciado",

    unknown:
      "Não sei informar",
  };

  return (
    labels[
      String(value ?? "")
    ] ||
    translate(value)
  );
}

/* =========================================================
   DOMÍNIOS E BRIEFING INTERNO V4.1
========================================================= */

function domainLabel(
  domain: unknown,
): string {
  const value =
    String(domain || "")
      .trim()
      .toLowerCase();

  const domains: Record<
    string,
    string
  > = {
    network:
      "Rede e Perímetro",

    endpoint:
      "Endpoints",

    endpoints:
      "Endpoints",

    backup:
      "Backup e Continuidade",

    continuity:
      "Backup e Continuidade",

    identity:
      "Identidade e Acesso",
  };

  return (
    domains[value] ||
    displayValue(domain)
  );
}

function publicDomainLabel(
  domain: unknown,
): string {
  const value =
    String(domain || "")
      .trim()
      .toLowerCase();

  const domains: Record<
    string,
    string
  > = {
    network:
      "Internet e rede",

    endpoint:
      "Computadores",

    endpoints:
      "Computadores",

    backup:
      "Dados e backup",

    continuity:
      "Dados e backup",

    identity:
      "Contas e acessos",
  };

  return (
    domains[value] ||
    displayValue(domain)
  );
}

function normalizeScore(
  value: unknown,
): number | null {
  const score =
    Number(value);

  if (
    !Number.isFinite(score)
  ) {
    return null;
  }

  return Math.max(
    0,
    Math.min(100, Math.round(score)),
  );
}

function scoreLabel(
  value: unknown,
): string {
  const score =
    normalizeScore(value);

  return score === null
    ? "Não avaliado"
    : `${score}/100`;
}

function maturityLabel(
  score: number | null,
): string {
  if (score === null) {
    return "Não avaliado";
  }

  if (score >= 80) {
    return "Avançada";
  }

  if (score >= 65) {
    return "Adequada";
  }

  if (score >= 45) {
    return "Intermediária";
  }

  if (score >= 25) {
    return "Básica";
  }

  return "Muito baixa";
}

function money(
  value: unknown,
): string {
  const number =
    Number(value);

  if (!Number.isFinite(number)) {
    return "Não informado";
  }

  return new Intl.NumberFormat(
    "pt-BR",
    {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    },
  ).format(number);
}

function getCalculatedResult(
  responseData: {
    calculated_result?: unknown;
  } | null | undefined,
): Record<string, unknown> {
  return getObject(
    responseData?.calculated_result,
  );
}

function getArray(
  value: unknown,
): unknown[] {
  return Array.isArray(value)
    ? value
    : [];
}

function readNestedObject(
  object: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  return getObject(
    object[key],
  );
}

function readinessText(
  value: unknown,
): {
  answered: number;
  total: number;
  percentage: number;
  missing: string[];
} {
  const object =
    getObject(value);

  const answered =
    getNumber(
      object,
      ["answered"],
    ) ?? 0;

  const total =
    getNumber(
      object,
      ["total"],
    ) ?? 0;

  const percentage =
    getNumber(
      object,
      ["percentage"],
    ) ?? 0;

  const missing =
    Array.isArray(
      object.missing,
    )
      ? object.missing
          .filter(
            (item) =>
              typeof item ===
              "string",
          )
          .map(String)
      : [];

  return {
    answered,
    total,
    percentage,
    missing,
  };
}

function readinessBadge(
  label: string,
  readiness: {
    answered: number;
    total: number;
    percentage: number;
    missing: string[];
  },
): string {
  const status =
    readiness.percentage >= 85
      ? "Pronto para pré-dimensionamento"
      : readiness.percentage >= 60
        ? "Pré-dimensionável com confirmações"
        : "Ainda faltam dados importantes";

  const color =
    readiness.percentage >= 85
      ? "#047857"
      : readiness.percentage >= 60
        ? "#0e7490"
        : "#b45309";

  const bg =
    readiness.percentage >= 85
      ? "#ecfdf5"
      : readiness.percentage >= 60
        ? "#ecfeff"
        : "#fffbeb";

  return `
    <div style="
      border:1px solid #e2e8f0;
      border-radius:12px;
      padding:15px;
      margin-bottom:12px;
    ">
      <div style="
        font-size:15px;
        font-weight:700;
        color:#0f172a;
      ">
        ${escapeHtml(label)}
      </div>

      <div style="
        display:inline-block;
        margin-top:8px;
        padding:4px 9px;
        border-radius:999px;
        font-size:11px;
        font-weight:700;
        color:${color};
        background:${bg};
        border:1px solid #e2e8f0;
      ">
        ${readiness.answered}/${readiness.total} dados · ${Math.round(readiness.percentage)}%
      </div>

      <div style="
        margin-top:8px;
        font-size:12px;
        color:#475569;
      ">
        ${escapeHtml(status)}
      </div>

      <div style="
        margin-top:8px;
        font-size:12px;
        line-height:1.55;
        color:#64748b;
      ">
        <strong>Confirmar:</strong>
        ${
          readiness.missing.length
            ? escapeHtml(
                readiness.missing.join(", "),
              )
            : "Nenhuma pendência essencial identificada."
        }
      </div>
    </div>
  `;
}

function findingCard(
  finding: unknown,
  index: number,
): string {
  const item =
    getObject(finding);

  return `
    <div style="
      border:1px solid #e2e8f0;
      border-radius:10px;
      padding:14px;
      margin-bottom:12px;
    ">
      <div style="
        font-size:11px;
        color:#0f766e;
        font-weight:700;
        text-transform:uppercase;
        letter-spacing:.08em;
      ">
        #${index + 1}
        ·
        ${escapeHtml(
          displayValue(
            item.domain,
          ),
        )}
        ·
        ${escapeHtml(
          displayValue(
            item.severity,
          ),
        )}
      </div>

      <div style="
        margin-top:5px;
        font-size:15px;
        font-weight:700;
        color:#0f172a;
      ">
        ${escapeHtml(
          displayValue(
            item.title,
          ),
        )}
      </div>

      <p style="
        margin:8px 0 0;
        font-size:13px;
        line-height:1.55;
        color:#334155;
      ">
        <strong>Situação:</strong>
        ${escapeHtml(
          displayValue(
            item.situation,
          ),
        )}
      </p>

      <p style="
        margin:6px 0 0;
        font-size:13px;
        line-height:1.55;
        color:#334155;
      ">
        <strong>Impacto:</strong>
        ${escapeHtml(
          displayValue(
            item.consequence,
          ),
        )}
      </p>

      <p style="
        margin:6px 0 0;
        font-size:12px;
        line-height:1.55;
        color:#64748b;
      ">
        <strong>Ponto técnico:</strong>
        ${escapeHtml(
          displayValue(
            item.technical,
          ),
        )}
      </p>
    </div>
  `;
}

function criticalRuleCard(
  rule: unknown,
): string {
  const item =
    getObject(rule);

  return `
    <div style="
      border-left:4px solid #f59e0b;
      background:#fffbeb;
      padding:11px 13px;
      margin-bottom:9px;
      border-radius:7px;
    ">
      <div style="
        font-size:13px;
        font-weight:700;
        color:#92400e;
      ">
        ${escapeHtml(
          displayValue(
            item.title,
          ),
        )}
      </div>

      <div style="
        margin-top:3px;
        font-size:12px;
        line-height:1.5;
        color:#78350f;
      ">
        ${escapeHtml(
          displayValue(
            item.reason,
          ),
        )}
      </div>
    </div>
  `;
}

/* =========================================================
   HTML HELPERS
========================================================= */

function emailRow(
  label: string,
  value: unknown,
) {
  return `
    <tr>
      <td style="
        padding:8px 0;
        color:#64748b;
        width:42%;
        vertical-align:top;
      ">
        ${escapeHtml(label)}
      </td>

      <td style="
        padding:8px 0;
        color:#0f172a;
        font-weight:600;
        vertical-align:top;
      ">
        ${escapeHtml(
          displayValue(value),
        )}
      </td>
    </tr>
  `;
}

function sectionTitle(
  title: string,
) {
  return `
    <div style="
      margin-top:30px;
      margin-bottom:10px;
      font-size:11px;
      letter-spacing:1.3px;
      text-transform:uppercase;
      color:#0f766e;
      font-weight:700;
    ">
      ${escapeHtml(title)}
    </div>
  `;
}

/* =========================================================
   VALIDAÇÃO
========================================================= */

async function validateAssessment(
  assessmentId: string,
  publicToken: string,
) {
  if (
    !assessmentId ||
    !publicToken
  ) {
    return {
      data: null,
      error:
        "Assessment ou token ausente.",
    };
  }

  const {
    data,
    error,
  } = await supabaseAdmin
    .from("assessments")
    .select(
      "id, public_token, status, account_manager_id",
    )
    .eq(
      "id",
      assessmentId,
    )
    .eq(
      "public_token",
      publicToken,
    )
    .maybeSingle();

  if (error) {
    console.error(
      "Erro ao validar assessment:",
      error,
    );

    return {
      data: null,
      error:
        "Falha ao validar o assessment.",
    };
  }

  if (!data) {
    return {
      data: null,
      error:
        "Assessment não encontrado ou token inválido.",
    };
  }

  return {
    data,
    error: null,
  };
}

/* =========================================================
   LINK INTERNO SEGURO DO RELATÓRIO
========================================================= */

const DEFAULT_INTERNAL_REPORT_TTL_DAYS =
  5;

function bytesToBase64Url(
  bytes: Uint8Array,
): string {
  let binary = "";

  for (
    let index = 0;
    index < bytes.length;
    index += 1
  ) {
    binary += String.fromCharCode(
      bytes[index],
    );
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function stringToBase64Url(
  value: string,
): string {
  return bytesToBase64Url(
    new TextEncoder().encode(
      value,
    ),
  );
}

async function signInternalReportPayload(
  payloadBase64: string,
  secret: string,
): Promise<string> {
  const key =
    await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(
        secret,
      ),
      {
        name: "HMAC",
        hash: "SHA-256",
      },
      false,
      ["sign"],
    );

  const signature =
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(
        payloadBase64,
      ),
    );

  return bytesToBase64Url(
    new Uint8Array(
      signature,
    ),
  );
}

function internalReportSigningSecret():string|null {
  const configured=Deno.env.get("INTERNAL_REPORT_LINK_SECRET");
  if(configured)return configured;
  try{return "concierge-internal-report-v1:"+getAdminKey();}catch{return null;}
}

async function createInternalReportToken(
  assessmentId: string, issuedAt=Date.now(),
): Promise<string | null> {
  const secret = internalReportSigningSecret();

  if (!secret) {
    console.warn(
      "Nenhuma chave privada disponível para assinar o acesso interno.",
    );

    return null;
  }

  const ttlDaysRaw =
    Number(
      Deno.env.get(
        "INTERNAL_REPORT_LINK_TTL_DAYS",
      ) ||
        DEFAULT_INTERNAL_REPORT_TTL_DAYS,
    );

  const ttlDays =
    Number.isFinite(
      ttlDaysRaw,
    ) &&
    ttlDaysRaw > 0
      ? ttlDaysRaw
      : DEFAULT_INTERNAL_REPORT_TTL_DAYS;

  const expiresAt =
    Math.floor(
      issuedAt / 1000,
    ) +
    Math.round(
      ttlDays *
        24 *
        60 *
        60,
    );

  const payload = {
    assessmentId,
    exp: expiresAt,
    purpose:
      "internal-report",
    version: 1,
  };

  const payloadBase64 =
    stringToBase64Url(
      JSON.stringify(
        payload,
      ),
    );

  const signature =
    await signInternalReportPayload(
      payloadBase64,
      secret,
    );

  return `${payloadBase64}.${signature}`;
}

function buildInternalReportUrl(
  token: string,
  mode: "standard" | "executive" = "standard",
): string {
  const appUrl =
    (
      Deno.env.get(
        "ASSESSMENT_APP_URL",
      ) ||
      "https://concierge-security-assessment.pages.dev"
    ).replace(
      /\/+$/,
      "",
    );

  const path = mode === "executive" ? "/executive" : "/resultado";

  return (
    `${appUrl}${path}?internalReport=` +
    encodeURIComponent(
      token,
    )
  );
}


function base64UrlToBytes(
  value: string,
): Uint8Array {
  const normalized =
    value
      .replace(/-/g, "+")
      .replace(/_/g, "/");

  const padded =
    normalized +
    "=".repeat(
      (4 -
        (normalized.length %
          4)) %
        4,
    );

  const binary =
    atob(padded);

  const bytes =
    new Uint8Array(
      binary.length,
    );

  for (
    let index = 0;
    index < binary.length;
    index += 1
  ) {
    bytes[index] =
      binary.charCodeAt(
        index,
      );
  }

  return bytes;
}

function base64UrlToString(
  value: string,
): string {
  return new TextDecoder().decode(
    base64UrlToBytes(
      value,
    ),
  );
}

async function verifyInternalReportToken(
  token: string,
): Promise<{
  assessmentId: string;
  exp: number;
} | null> {
  const secret = internalReportSigningSecret();

  if (
    !secret ||
    !token
  ) {
    return null;
  }

  const parts =
    token.split(".");

  if (
    parts.length !== 2
  ) {
    return null;
  }

  const [
    payloadBase64,
    suppliedSignature,
  ] = parts;

  const expectedSignature =
    await signInternalReportPayload(
      payloadBase64,
      secret,
    );

  const suppliedBytes =
    new TextEncoder().encode(
      suppliedSignature,
    );

  const expectedBytes =
    new TextEncoder().encode(
      expectedSignature,
    );

  if (
    suppliedBytes.length !==
    expectedBytes.length
  ) {
    return null;
  }

  let difference = 0;

  for (
    let index = 0;
    index <
    suppliedBytes.length;
    index += 1
  ) {
    difference |=
      suppliedBytes[index] ^
      expectedBytes[index];
  }

  if (difference !== 0) {
    return null;
  }

  let payload: Record<
    string,
    unknown
  >;

  try {
    payload =
      JSON.parse(
        base64UrlToString(
          payloadBase64,
        ),
      );
  } catch {
    return null;
  }

  const assessmentId =
    typeof payload.assessmentId ===
    "string"
      ? payload.assessmentId
      : "";

  const exp =
    typeof payload.exp ===
      "number" &&
    Number.isFinite(
      payload.exp,
    )
      ? payload.exp
      : 0;

  if (
    !assessmentId ||
    payload.purpose !==
      "internal-report" ||
    payload.version !== 1 ||
    exp <=
      Math.floor(
        Date.now() / 1000,
      )
  ) {
    return null;
  }

  return {
    assessmentId,
    exp,
  };
}

async function getInternalReport(
  payload: InternalReportPayload,
) {
  const verified =
    await verifyInternalReportToken(
      payload.token,
    );

  if (!verified) {
    return jsonResponse(
      {
        success: false,
        error:
          "Link interno inválido ou expirado.",
      },
      403,
    );
  }

  const {
    data: assessment,
    error: assessmentError,
  } = await supabaseAdmin
    .from("assessments")
    .select(
      "id, status, completed_at, methodology_version",
    )
    .eq(
      "id",
      verified.assessmentId,
    )
    .maybeSingle();

  if (
    assessmentError ||
    !assessment ||
    assessment.status !==
      "completed"
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          "Relatório não encontrado ou ainda não concluído.",
      },
      404,
    );
  }

  const {
    data: responseData,
    error: responseError,
  } = await supabaseAdmin
    .from(
      "assessment_responses",
    )
    .select(
      "answers",
    )
    .eq(
      "assessment_id",
      verified.assessmentId,
    )
    .maybeSingle();

  if (
    responseError ||
    !responseData
  ) {
    return jsonResponse(
      {
        success: false,
        error:
          "Não foi possível carregar o relatório.",
      },
      500,
    );
  }

  const answers =
    getObject(
      responseData.answers,
    );

  return jsonResponse({
    success: true,
    assessmentId:
      verified.assessmentId,
    expiresAt:
      new Date(
        verified.exp * 1000,
      ).toISOString(),
    answers,
    methodologyVersion: assessment.methodology_version,
  });
}

/** Briefing privado: somente token interno assinado e vigente, nunca token público. */
/** Só retorna contato comercial vinculado ao próprio diagnóstico autenticado. */
async function getReportContact(payload: {token?:string;assessmentId?:string;publicToken?:string}) {
  let assessment;
  if(payload.token){
    if(!isSafeToken(payload.token,MAX_INTERNAL_TOKEN_LENGTH)) return jsonResponse({success:false},403);
    const verified=await verifyInternalReportToken(payload.token);if(!verified)return jsonResponse({success:false},403);
    const {data,error}=await supabaseAdmin.from("assessments").select("status,account_manager_id").eq("id",verified.assessmentId).maybeSingle();if(error)return jsonResponse({success:false},500);assessment=data;
  }else{
    if(!isUuid(payload.assessmentId)||!isSafeToken(payload.publicToken))return jsonResponse({success:false},403);
    const validation=await validateAssessment(payload.assessmentId,payload.publicToken);assessment=validation.data;
  }
  if(!assessment||assessment.status!=="completed")return jsonResponse({success:false},403);
  if(!assessment.account_manager_id)return jsonResponse({success:true,contact:null});
  const {data:manager,error}=await supabaseAdmin.from("account_managers").select("name,email").eq("id",assessment.account_manager_id).eq("active",true).maybeSingle();
  if(error)return jsonResponse({success:false},500);
  return jsonResponse({success:true,contact:manager?{name:manager.name,email:manager.email}:null});
}

async function getInternalBriefing(payload: InternalReportPayload) {
  const verified = await verifyInternalReportToken(payload.token);
  if (!verified) return jsonResponse({success:false,error:"Link interno inválido ou expirado."},403);
  const {data:assessment,error:assessmentError} = await supabaseAdmin.from("assessments").select("*").eq("id",verified.assessmentId).maybeSingle();
  if(assessmentError || !assessment || assessment.status!=="completed") return jsonResponse({success:false,error:"Diagnóstico não encontrado ou não concluído."},404);
  const {data:response,error:responseError}=await supabaseAdmin.from("assessment_responses").select("answers, calculated_result").eq("assessment_id",verified.assessmentId).maybeSingle();
  if(responseError || !response) return jsonResponse({success:false,error:"Não foi possível carregar o briefing."},500);
  const manager=SINGLE_NOTIFICATION_RECIPIENT;
  const answers=getObject(response.answers);
  const calculated=getCalculatedResult(response);
  const executive=answers.executiveAssessment===true || assessment.source_ref==="executive" || String(assessment.methodology_version||"").endsWith("-executive");
  const email=buildInternalNotificationEmail({assessment,answers,calculated,manager:manager || {name:"Responsável Concierge",email:""},executive,reportUrl:buildInternalReportUrl(payload.token,executive ? "executive" : "standard")});
  return jsonResponse({success:true,subject:email.subject,html:email.html,handoff:buildExperienceHandoff(answers,executive?"executive":"full"),companyName:assessment.company_name,methodologyVersion:assessment.methodology_version,expiresAt:new Date(verified.exp*1000).toISOString()});
}

/* =========================================================
   RESEND
========================================================= */

const SINGLE_NOTIFICATION_RECIPIENT={name:"Fernando Muniz",email:"fernando.muniz@concierge.seg.br",public_ref:"fernando"};
/** Fase de destinatário único: ref continua sendo atribuição, não condição de envio. */
async function notificationRecipient(){
  const select="id,name,email,public_ref,active";
  const {data:existing,error}=await supabaseAdmin.from("account_managers").select(select).eq("public_ref",SINGLE_NOTIFICATION_RECIPIENT.public_ref).maybeSingle();
  if(error)throw Error("Não foi possível consultar o destinatário interno.");
  if(existing)return {...existing,...SINGLE_NOTIFICATION_RECIPIENT};
  const {data:created,error:insertError}=await supabaseAdmin.from("account_managers").upsert({...SINGLE_NOTIFICATION_RECIPIENT,active:true},{onConflict:"public_ref",ignoreDuplicates:true}).select(select).maybeSingle();
  if(insertError)throw Error("Não foi possível registrar o destinatário interno.");
  if(created)return {...created,...SINGLE_NOTIFICATION_RECIPIENT};
  const {data:concurrent,error:retryError}=await supabaseAdmin.from("account_managers").select(select).eq("public_ref",SINGLE_NOTIFICATION_RECIPIENT.public_ref).maybeSingle();
  if(retryError||!concurrent)throw Error("Destinatário interno indisponível.");
  return {...concurrent,...SINGLE_NOTIFICATION_RECIPIENT};
}

async function sendAssessmentNotification(assessmentId:string) {
  try {
    const outcome=await sendOnce(assessmentId);
    if(!outcome.sent) console.error("assessment-mail-v12",{assessmentId,reason:outcome.reason});
    return outcome;
  } catch(err) {
    console.error("assessment-mail-v12",{assessmentId,reason:"prepare_failed",error:err instanceof Error ? err.name : "unknown"});
    return {sent:false,reason:"prepare_failed"};
  }
}
async function sendOnce(
  assessmentId: string,
) {
  const resendApiKey =
    Deno.env.get(
      "RESEND_API_KEY",
    );

  if (!resendApiKey) {
    return {
      sent: false,
      reason:
        "resend_not_configured",
    };
  }

  // O endereço de teste vem exclusivamente da variável privada do servidor.
  const configuredOverride = Deno.env.get("TEST_EMAIL_OVERRIDE");
  const resendFrom =
    Deno.env.get(
      "RESEND_FROM",
    ) ||
    "Concierge Security Assessment <onboarding@resend.dev>";

  const {
    data: assessment,
    error: assessmentError,
  } = await supabaseAdmin
    .from("assessments")
    .select(`
      id,
      company_name,
      company_sector,
      respondent_name,
      respondent_role,
      respondent_email,
      users_count,
      units_count,
      overall_score,
      network_score,
      endpoint_score,
      continuity_score,
      identity_score,
      coverage_percent,
      priority_domain,
      methodology_version,
      source_ref,
      account_manager_id,
      completed_at
    `)
    .eq(
      "id",
      assessmentId,
    )
    .single();

  if (
    assessmentError ||
    !assessment
  ) {
    console.error(
      "Assessment não encontrado para notificação:",
      assessmentError,
    );

    return {
      sent: false,
      reason:
        "assessment_not_found",
    };
  }

  const {
    data: responseData,
    error: responseError,
  } = await supabaseAdmin
    .from(
      "assessment_responses",
    )
    .select(
      "answers, calculated_result",
    )
    .eq(
      "assessment_id",
      assessmentId,
    )
    .maybeSingle();

  if(responseError||!responseData?.answers)return {sent:false,reason:"answers_unavailable"};

  const answers =
    getObject(
      responseData?.answers,
    );

  const calculated =
    getCalculatedResult(
      responseData,
    );

  const scoringSnapshot =
    getObject(
      calculated.scoringSnapshot,
    );

  const {data:delivered,error:deliveredError}=await supabaseAdmin.from("assessment_notifications").select("id,status").eq("assessment_id",assessmentId).eq("notification_type","email").eq("status","sent").limit(1).maybeSingle();
  if(deliveredError)return {sent:false,reason:"notification_status_unavailable"};
  if(delivered)return {sent:true,alreadySent:true};
  let manager;
  try{manager=await notificationRecipient();}catch(error){console.error("Falha ao preparar destinatário interno:",error instanceof Error?error.message:"Erro de cadastro");return {sent:false,reason:"default_recipient_unavailable"};}
  if(!assessment.account_manager_id){
    const {error:assignmentError}=await supabaseAdmin.from("assessments").update({account_manager_id:manager.id}).eq("id",assessmentId);
    if(assignmentError)console.error("Não foi possível vincular o responsável padrão ao diagnóstico.");
  }

  const {
    data: existingNotification,
    error:
      existingNotificationError,
  } = await supabaseAdmin
    .from(
      "assessment_notifications",
    )
    .select(
      "id, status, attempts, sent_at",
    )
    .eq(
      "assessment_id",
      assessmentId,
    )
    .eq(
      "account_manager_id",
      manager.id,
    )
    .eq(
      "notification_type",
      "email",
    )
    .maybeSingle();

  if (existingNotificationError) return {sent:false,reason:"notification_status_unavailable"};

  if (
    existingNotification
      ?.status === "sent"
  ) {
    return {
      sent: true,
      alreadySent: true,
    };
  }

  const routing=resolveNotificationRecipient(configuredOverride,manager.email);
  if(!routing.ok)return {sent:false,reason:routing.reason};
  const {actual:actualRecipient,testRecipient:testEmailOverride}=routing;

  let notificationId =
    existingNotification?.id ||
    null;

  if (!notificationId) {
    const {
      data: notification,
      error:
        notificationError,
    } = await supabaseAdmin
      .from(
        "assessment_notifications",
      )
      .insert({
        assessment_id:
          assessmentId,

        account_manager_id:
          manager.id,

        notification_type:
          "email",

        recipient_email:
          actualRecipient,

        status:
          "pending",

        attempts:
          0,
      })
      .select("id")
      .single();

    if (
      notificationError ||
      !notification
    ) {
      return {
        sent: false,
        reason:
          "notification_create_failed",
      };
    }

    notificationId =
      notification.id;
  }

  const {error:recipientTrackingError}=await supabaseAdmin.from("assessment_notifications")
    .update({recipient_email:actualRecipient}).eq("id",notificationId);
  if(recipientTrackingError)return {sent:false,reason:"recipient_tracking_failed"};
  const nextAttempt =
    (
      existingNotification
        ?.attempts || 0
    ) + 1;

  // O conteúdo é interno. O envio é centralizado no destinatário único nesta fase.
  const isExecutiveAssessment =
    answers.executiveAssessment===true || assessment.source_ref === "executive" ||
    String(assessment.methodology_version || "").endsWith("-executive") ||
    (getString(calculated, ["methodologyVersion"]) || "").endsWith("-executive");

  try {
  const internalReportToken = await createInternalReportToken(assessmentId, Date.parse(assessment.completed_at)||Date.now());
  const internalReportUrl = internalReportToken
    ? buildInternalReportUrl(
        internalReportToken,
        isExecutiveAssessment ? "executive" : "standard",
      )
    : null;

  const { html, subject: emailSubject } = buildInternalNotificationEmail({
    assessment,
    answers,
    calculated,
    manager,
    reportUrl: internalReportUrl,
    briefingUrl: internalReportToken ? buildInternalReportUrl(internalReportToken, "executive").replace("?internalReport=", "?briefingInterno=") : null,
    testRecipient: testEmailOverride,
    executive: isExecutiveAssessment,
  });

    const resendResponse =
      await fetch(
        "https://api.resend.com/emails",
        {
          method: "POST",
          signal: AbortSignal.timeout(10000),

          headers: {
            "Idempotency-Key": await notificationIdempotencyKey(assessmentId,testEmailOverride),
            Authorization:
              `Bearer ${resendApiKey}`,

            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            from:
              resendFrom,

            to: [
              actualRecipient,
            ],

            subject:
              emailSubject,

            html,
          }),
        },
      );

    const resendData=await resendResponse.json().catch(()=>({}));
    if(!resendResponse.ok||!resendData?.id){
      console.error("assessment-mail-v12",{assessmentId,status:resendResponse.status,code:resendData?.name||"invalid_response",sandbox:resendFrom.includes("@resend.dev")});
    }

    if (
      !resendResponse.ok || !resendData?.id
    ) {
      await supabaseAdmin
        .from(
          "assessment_notifications",
        )
        .update({
          status:
            "failed",

          error_message:
            truncateForLog(
              resendData,
            ),

          attempts:
            nextAttempt,
        })
        .eq(
          "id",
          notificationId,
        );

      return {
        sent: false,
        reason:
          "resend_failed",
        error:
          "Falha no envio da notificação.",
      };
    }

    const {error:trackingError}=await supabaseAdmin.from("assessment_notifications").update({status:"sent",

        provider_message_id:
          resendData?.id ||
          null,

        error_message:
          null,

        attempts:
          nextAttempt,

        sent_at:
          new Date()
            .toISOString(),
      })
      .eq(
        "id",
        notificationId,
      );

    if(trackingError) console.error("assessment-mail-v12",{assessmentId,reason:"accepted_tracking_failed",providerId:resendData.id});
    return {
      sent: true,

      providerMessageId:
        resendData?.id ||
        null,
    };
  } catch (error) {
    await supabaseAdmin
      .from(
        "assessment_notifications",
      )
      .update({
        status:
          "failed",

        error_message:
          error instanceof Error
            ? error.message
            : "Erro desconhecido",

        attempts:
          nextAttempt,
      })
      .eq(
        "id",
        notificationId,
      );

    return {
      sent: false,
      reason:
        "unexpected_error",
    };
  }
}

/* =========================================================
   CREATE
========================================================= */

async function createAssessment(
  payload: CreatePayload,
) {
  let accountManagerId:
    string | null = null;

  const ref =
    clampText(
      payload.ref,
      80,
    )
      ?.toLowerCase() ||
    null;

  if (ref) {
    const {
      data: manager,
      error: managerError,
    } = await supabaseAdmin
      .from(
        "account_managers",
      )
      .select(
        "id, active",
      )
      .eq(
        "public_ref",
        ref,
      )
      .eq(
        "active",
        true,
      )
      .maybeSingle();

    if (managerError) {
      return jsonResponse(
        {
          success: false,

          error:
            "Não foi possível validar o responsável comercial.",
        },
        500,
      );
    }

    if (manager) {
      accountManagerId =
        manager.id;
    }
  }

  const {
    data: assessment,
    error,
  } = await supabaseAdmin
    .from("assessments")
    .insert({
      account_manager_id:
        accountManagerId,

      source_ref:
        clampText(
          payload.source,
          120,
        ),

      status:
        "draft",

      methodology_version:
        "v4.1-adaptive-refined",

      started_at:
        new Date()
          .toISOString(),

      privacy_notice_version:
        payload
          .privacyNoticeVersion ||
        null,

      privacy_acknowledged_at:
        payload
          .consentAt ||
        null,
    })
    .select(
      "id, public_token, status, account_manager_id",
    )
    .single();

  if (
    error ||
    !assessment
  ) {
    return jsonResponse(
      {
        success: false,

        error:
          "Não foi possível iniciar o diagnóstico.",
      },
      500,
    );
  }

  const initialAnswers = {
    _metadata: {
      currentStep: 1,

      privacyNoticeVersion:
        payload
          .privacyNoticeVersion ||
        null,

      consentAt:
        payload
          .consentAt ||
        null,
    },
  };

  const {
    error: responseError,
  } = await supabaseAdmin
    .from(
      "assessment_responses",
    )
    .insert({
      assessment_id:
        assessment.id,

      answers:
        initialAnswers,

      calculated_result:
        {},
    });

  if (responseError) {
    await supabaseAdmin
      .from("assessments")
      .delete()
      .eq(
        "id",
        assessment.id,
      );

    return jsonResponse(
      {
        success: false,

        error:
          "Não foi possível preparar o diagnóstico.",
      },
      500,
    );
  }

  return jsonResponse({
    success: true,

    assessmentId:
      assessment.id,

    publicToken:
      assessment
        .public_token,

    assigned:
      Boolean(
        assessment
          .account_manager_id,
      ),
  });
}

/* =========================================================
   SAVE
========================================================= */

async function saveAssessment(
  payload: SavePayload,
) {
  const validation =
    await validateAssessment(
      payload.assessmentId,
      payload.publicToken,
    );

  if (!validation.data) {
    return jsonResponse(
      {
        success: false,

        error:
          validation.error,
      },
      403,
    );
  }

  if (
    validation.data.status !==
    "draft"
  ) {
    return jsonResponse(
      {
        success: false,

        error:
          "Este diagnóstico já foi finalizado.",
      },
      409,
    );
  }

  if (
    !payload.answers ||
    typeof payload.answers !==
      "object" ||
    Array.isArray(
      payload.answers,
    )
  ) {
    return jsonResponse(
      {
        success: false,

        error:
          "Formato de respostas inválido.",
      },
      400,
    );
  }

  const existingMetadata =
    getObject(
      payload.answers
        ._metadata,
    );

  const answers = {
    ...payload.answers,

    _metadata: {
      ...existingMetadata,

      currentStep:
        typeof payload
          .currentStep ===
          "number"
          ? payload.currentStep
          : null,

      lastSavedAt:
        new Date()
          .toISOString(),
    },
  };

  const {
    error: answersError,
  } = await supabaseAdmin
    .from(
      "assessment_responses",
    )
    .update({
      answers,
    })
    .eq(
      "assessment_id",
      payload.assessmentId,
    );

  if (answersError) {
    return jsonResponse(
      {
        success: false,

        error:
          "Falha ao salvar as respostas.",
      },
      500,
    );
  }

  const companyName =
    getString(
      payload.answers,
      ["companyName"],
    );

  const companySector =
    getSector(
      payload.answers,
    );

  const respondentName =
    getString(
      payload.answers,
      ["contactName"],
    );

  const respondentRole =
    getString(
      payload.answers,
      ["contactRole"],
    );

  const respondentEmail =
    getString(
      payload.answers,
      ["contactEmail"],
    );

  const usersCount =
    getNumber(
      payload.answers,
      ["users"],
    );

  const unitsCount =
    getNumber(
      payload.answers,
      ["sites"],
    );

  const {
    error: assessmentError,
  } = await supabaseAdmin
    .from("assessments")
    .update({
      company_name:
        companyName,

      company_sector:
        companySector,

      respondent_name:
        respondentName,

      respondent_role:
        respondentRole,

      respondent_email:
        respondentEmail,

      users_count:
        usersCount,

      units_count:
        unitsCount,

      methodology_version:
        payload.methodologyVersion ||
        "v4.1-adaptive-refined",
    })
    .eq(
      "id",
      payload.assessmentId,
    );

  if (assessmentError) {
    return jsonResponse(
      {
        success: false,

        error:
          "Respostas salvas, mas ocorreu falha ao atualizar o resumo.",
      },
      500,
    );
  }

  return jsonResponse({
    success: true,

    savedAt:
      new Date()
        .toISOString(),
  });
}

/* =========================================================
   COMPLETE
========================================================= */

async function completeAssessment(
  payload: CompletePayload,
) {
  const validation =
    await validateAssessment(
      payload.assessmentId,
      payload.publicToken,
    );

  if (!validation.data) {
    return jsonResponse(
      {
        success: false,

        error:
          validation.error,
      },
      403,
    );
  }

  if (
    validation.data.status ===
    "completed"
  ) {
    const notification =
      await sendAssessmentNotification(
        payload.assessmentId,
      );

    return jsonResponse({
      success: true,

      alreadyCompleted:
        true,

      assessmentId:
        payload.assessmentId,

      notification,
    });
  }

  if(payload.answers===undefined && payload.result===undefined)
    return jsonResponse({success:false,error:"O diagnóstico ainda não foi concluído."},409);
  if (
    !payload.answers ||
    typeof payload.answers !==
      "object" ||
    Array.isArray(
      payload.answers,
    )
  ) {
    return jsonResponse(
      {
        success: false,

        error:
          "Formato de respostas inválido.",
      },
      400,
    );
  }

  if (
    !payload.result ||
    typeof payload.result !==
      "object"
  ) {
    return jsonResponse(
      {
        success: false,

        error:
          "Resultado do diagnóstico ausente.",
      },
      400,
    );
  }

  if (payload.result.methodologyVersion === EXECUTIVE_METHODOLOGY) {
    if(!isExecutiveAnswers(payload.answers)) return jsonResponse({success:false,error:"Respostas executivas inválidas para a metodologia."},400);
    const r=calculateExecutiveResult(payload.answers);
    const area=(key:string)=>r.areas.find(x=>x.key===key)?.score ?? null;
    payload.result={...payload.result,methodologyVersion:EXECUTIVE_METHODOLOGY,overallScore:r.overall,networkScore:area("response"),endpointScore:area("protection"),continuityScore:area("continuity"),identityScore:area("identity"),priorityDomain:r.areas[0]?.key,priorityLabel:r.areas[0]?.label,findings:r.priorities.map(p=>({title:p.title,situation:p.why,consequence:p.why,action:p.action,area:p.area}))};
  }

  const now =
    new Date()
      .toISOString();

  const existingMetadata =
    getObject(
      payload.answers
        ._metadata,
    );

  const finalAnswers = {
    ...payload.answers,

    _metadata: {
      ...existingMetadata,

      completedAt:
        now,
    },
  };

  const {
    error: responseError,
  } = await supabaseAdmin
    .from(
      "assessment_responses",
    )
    .update({
      answers:
        finalAnswers,

      calculated_result:
        payload.result,
    })
    .eq(
      "assessment_id",
      payload.assessmentId,
    );

  if (responseError) {
    return jsonResponse(
      {
        success: false,

        error:
          "Falha ao registrar o resultado final.",
      },
      500,
    );
  }

  const companyName =
    getString(
      payload.answers,
      ["companyName"],
    );

  const companySector =
    getSector(
      payload.answers,
    );

  const respondentName =
    getString(
      payload.answers,
      ["contactName"],
    );

  const respondentRole =
    getString(
      payload.answers,
      ["contactRole"],
    );

  const respondentEmail =
    getString(
      payload.answers,
      ["contactEmail"],
    );

  const usersCount =
    getNumber(
      payload.answers,
      ["users"],
    );

  const unitsCount =
    getNumber(
      payload.answers,
      ["sites"],
    );

  const {
    overallScore = null,
    networkScore = null,
    endpointScore = null,
    continuityScore = null,
    identityScore = null,
    coveragePercent = null,
    priorityDomain = null,
    methodologyVersion =
      "v4.1-adaptive-refined",
  } = payload.result;

  const {
    error: completeError,
  } = await supabaseAdmin
    .from("assessments")
    .update({
      status:
        "completed",

      company_name:
        companyName,

      company_sector:
        companySector,

      respondent_name:
        respondentName,

      respondent_role:
        respondentRole,

      respondent_email:
        respondentEmail,

      users_count:
        usersCount,

      units_count:
        unitsCount,

      overall_score:
        overallScore,

      network_score:
        networkScore,

      endpoint_score:
        endpointScore,

      continuity_score:
        continuityScore,

      identity_score:
        identityScore,

      coverage_percent:
        coveragePercent,

      priority_domain:
        priorityDomain,

      methodology_version:
        methodologyVersion,

      completed_at:
        now,
    })
    .eq(
      "id",
      payload.assessmentId,
    );

  if (completeError) {
    return jsonResponse(
      {
        success: false,

        error:
          "Falha ao concluir o diagnóstico.",
      },
      500,
    );
  }

  const notification =
    await sendAssessmentNotification(
      payload.assessmentId,
    );

  return jsonResponse({
    success: true,

    assessmentId:
      payload.assessmentId,

    completedAt:
      now,

    notification,
  });
}

/* =========================================================
   HTTP
========================================================= */

function isOriginAllowed(
  req: Request,
): boolean {
  const origin =
    req.headers.get(
      "origin",
    );

  if (!origin) {
    return true;
  }

  return getAllowedOrigins()
    .has(origin);
}

Deno.serve(
  async (req) => {
    if (
      req.method ===
      "OPTIONS"
    ) {
      if (
        !isOriginAllowed(
          req,
        )
      ) {
        return jsonResponse(
          {
            success:
              false,

            error:
              "Origem não permitida.",
          },
          403,
          req,
        );
      }

      return new Response(
        "ok",
        {
          headers:
            getCorsHeaders(
              req,
            ),
        },
      );
    }

    if (
      !isOriginAllowed(
        req,
      )
    ) {
      return jsonResponse(
        {
          success:
            false,

          error:
            "Origem não permitida.",
        },
        403,
        req,
      );
    }

    if (
      req.method !==
      "POST"
    ) {
      return jsonResponse(
        {
          success:
            false,

          error:
            "Método não permitido.",
        },
        405,
        req,
      );
    }

    const contentLength =
      Number(
        req.headers.get(
          "content-length",
        ),
      );

    if (
      Number.isFinite(
        contentLength,
      ) &&
      contentLength >
        MAX_REQUEST_BYTES
    ) {
      return jsonResponse(
        {
          success:
            false,

          error:
            "Requisição muito grande.",
        },
        413,
        req,
      );
    }

    try {
      const rawBody =
        await req.text();

      if (
        new TextEncoder()
          .encode(
            rawBody,
          )
          .byteLength >
        MAX_REQUEST_BYTES
      ) {
        return jsonResponse(
          {
            success:
              false,

            error:
              "Requisição muito grande.",
          },
          413,
          req,
        );
      }

      let payload:
        RequestPayload;

      try {
        payload =
          JSON.parse(
            rawBody,
          ) as RequestPayload;
      } catch {
        return jsonResponse(
          {
            success:
              false,

            error:
              "JSON inválido.",
          },
          400,
          req,
        );
      }

      const commonError =
        validateCommonPayload(
          payload,
        );

      if (commonError) {
        return jsonResponse(
          {
            success:
              false,

            error:
              commonError,
          },
          400,
          req,
        );
      }

      switch (
        payload.action
      ) {
        case "create": {
          const error =
            validateCreatePayload(
              payload,
            );

          if (error) {
            return jsonResponse(
              {
                success:
                  false,

                error,
              },
              400,
              req,
            );
          }

          return withRequestHeaders(
            await createAssessment(
              payload,
            ),
            req,
          );
        }

        case "save": {
          const error =
            validateSavePayload(
              payload,
            );

          if (error) {
            return jsonResponse(
              {
                success:
                  false,

                error,
              },
              400,
              req,
            );
          }

          return withRequestHeaders(
            await saveAssessment(
              payload,
            ),
            req,
          );
        }

        case "complete": {
          const error =
            validateCompletePayload(
              payload,
            );

          if (error) {
            return jsonResponse(
              {
                success:
                  false,

                error,
              },
              400,
              req,
            );
          }

          return withRequestHeaders(
            await completeAssessment(
              payload,
            ),
            req,
          );
        }

        case "report_contact": return withRequestHeaders(await getReportContact(payload),req);

        case "internal_briefing":
        case "internal_report": {
          const error =
            validateInternalReportPayload(
              payload,
            );

          if (error) {
            return jsonResponse(
              {
                success:
                  false,

                error,
              },
              400,
              req,
            );
          }

          return withRequestHeaders(
            await (payload.action === "internal_briefing" ? getInternalBriefing(payload) : getInternalReport(payload)),
            req,
          );
        }

        default:
          return jsonResponse(
            {
              success:
                false,

              error:
                "Ação inválida.",
            },
            400,
            req,
          );
      }
    } catch (error) {
      console.error(
        "Erro inesperado na assessment-api:",
        truncateForLog(
          error,
        ),
      );

      return jsonResponse(
        {
          success:
            false,

          error:
            "Erro interno no processamento do diagnóstico.",
        },
        500,
        req,
      );
    }
  },
);
