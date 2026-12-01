/** Cálculo versionado, compartilhado por frontend e backend. */
export const EXECUTIVE_METHODOLOGY = "v4.6-executive";
export const LEGACY_EXECUTIVE_METHODOLOGY = "v4.5-executive";
type ItOwner = 'internal' | 'outsourced' | 'shared' | 'none' | 'unknown';
type OperationalImpact = 'low' | 'partial' | 'major' | 'halt' | 'unknown';
type ProtectionLevel = 'monitored' | 'basic' | 'native' | 'none' | 'unknown';
type BackupConfidence = 'tested' | 'exists' | 'partial' | 'none' | 'unknown';
type YesPartialNo = 'yes' | 'partial' | 'no' | 'unknown';
type AiGovernance = 'controlled' | 'partial' | 'open' | 'not_used' | 'unknown';
type AfterHours = 'yes' | 'business_hours' | 'ad_hoc' | 'no' | 'unknown';

export interface ExecutiveAnswers {
  companyName: string;
  contactName: string;
  contactEmail: string;
  computerCount: string;
  internetSpeedMbps: string;
  itOwner: ItOwner;
  operationalImpact: OperationalImpact;
  protection: ProtectionLevel;
  backup: BackupConfidence;
  mfa: YesPartialNo;
  aiGovernance: AiGovernance;
  afterHours: AfterHours;
  mainConcern: string;
}

const legacyScoreMap = {
  itOwner: { internal: 90, outsourced: 85, shared: 80, none: 25, unknown: 45 },
  protection: { monitored: 95, basic: 70, native: 50, none: 20, unknown: 40 },
  backup: { tested: 95, exists: 70, partial: 50, none: 15, unknown: 40 },
  mfa: { yes: 95, partial: 65, no: 20, unknown: 40 },
  ai: { controlled: 95, partial: 65, open: 25, not_used: 75, unknown: 45 },
  afterHours: { yes: 95, business_hours: 60, ad_hoc: 45, no: 20, unknown: 40 },
} as const;

// Ferramentas sem operação validada recebem crédito parcial. Ter TI não substitui
// acompanhamento da proteção nem cobertura fora do expediente. Desconhecido usa referência de incerteza, não ausência.
const calibratedScoreMap = {
  itOwner: { internal: 90, outsourced: 85, shared: 90, none: 15, unknown: 40 },
  protection: { monitored: 95, basic: 45, native: 30, none: 10, unknown: 40 },
  backup: { tested: 95, exists: 45, partial: 25, none: 10, unknown: 40 },
  mfa: { yes: 95, partial: 50, no: 10, unknown: 40 },
  ai: { controlled: 95, partial: 50, open: 20, not_used: 80, unknown: 40 },
  afterHours: { yes: 95, business_hours: 25, ad_hoc: 35, no: 10, unknown: 40 },
};
export function isExecutiveAnswers(value: Record<string, unknown>): value is Record<string, unknown> & ExecutiveAnswers {
  return Object.entries({ itOwner:calibratedScoreMap.itOwner, protection:calibratedScoreMap.protection, backup:calibratedScoreMap.backup, mfa:calibratedScoreMap.mfa, aiGovernance:calibratedScoreMap.ai, afterHours:calibratedScoreMap.afterHours }).every(([key,options]) => typeof value[key] === 'string' && Object.hasOwn(options,value[key] as string)) && ['low','partial','major','halt','unknown'].includes(String(value['operationalImpact']));
}

const avg = (...values: number[]) =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1));

function impactLabel(value: OperationalImpact) {
  switch (value) {
    case 'halt':
      return { label: 'Muito relevante', copy: 'Uma parada pode interromper a operação ou impedir atividades essenciais.' };
    case 'major':
      return { label: 'Relevante', copy: 'Uma indisponibilidade tende a afetar uma parte importante da operação e gerar pressão por recuperação rápida.' };
    case 'partial':
      return { label: 'Moderado', copy: 'A empresa consegue continuar parcialmente, mas com perda de produtividade ou dependência de alternativas manuais.' };
    case 'low':
      return { label: 'Menor', copy: 'A operação parece ter maior tolerância a interrupções curtas, mas ainda vale validar os serviços mais críticos.' };
    default:
      return { label: 'A validar', copy: 'O impacto de uma interrupção ainda precisa ser detalhado em uma conversa executiva.' };
  }
}

function recoveryImpactText(value: BackupConfidence) {
  if (value === 'tested') return 'A empresa informou que já confirmou a recuperação dos dados, reduzindo a incerteza em uma parada.';
  if (value === 'exists') return 'Há backup, mas a recuperação ainda não foi confirmada. Em uma crise, o tempo real de retorno pode surpreender.';
  if (value === 'partial') return 'Apenas parte das informações possui cópia. Uma falha pode deixar áreas importantes sem caminho claro de recuperação.';
  if (value === 'none') return 'Não há um processo de backup definido. Perda, exclusão indevida ou ransomware podem virar indisponibilidade e perda de informação.';
  return 'A capacidade de recuperação ainda precisa ser confirmada para saber quanto a empresa depende dos sistemas atuais.';
}

function responseImpactText(value: AfterHours) {
  if (value === 'yes') return 'Existe alguém ou uma equipe acionável fora do expediente, reduzindo o tempo até a primeira resposta.';
  if (value === 'business_hours') return 'Um incidente iniciado à noite ou no fim de semana pode esperar até o próximo expediente antes de começar a ser tratado.';
  if (value === 'ad_hoc') return 'A resposta depende de conseguir localizar alguém. Isso pode alongar o tempo entre o primeiro sinal e a contenção.';
  if (value === 'no') return 'Não há um responsável definido fora do expediente. As primeiras horas de um incidente podem passar sem ação coordenada.';
  return 'A cobertura fora do expediente ainda precisa ser confirmada, porque tempo de reação também influencia o impacto.';
}

function impactLead(value: OperationalImpact) {
  if (value === 'halt') return 'A continuidade do negócio depende fortemente da disponibilidade dos sistemas. Uma interrupção relevante pode parar atividades essenciais.';
  if (value === 'major') return 'Uma interrupção relevante tende a pressionar operação, atendimento e recuperação ao mesmo tempo.';
  if (value === 'partial') return 'Mesmo sem parar totalmente, a empresa pode pagar o incidente em produtividade, improvisos manuais e demora para voltar ao normal.';
  if (value === 'low') return 'A operação parece tolerar interrupções curtas, mas recuperação e tempo de resposta continuam definindo quanto o problema se prolonga.';
  return 'Ainda falta confirmar quanto uma indisponibilidade afeta a operação, mas recuperação e tempo de resposta já ajudam a indicar onde existe exposição.';
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}


export function calculateExecutiveResult(answers: ExecutiveAnswers, methodologyVersion = EXECUTIVE_METHODOLOGY) {
    const legacy = methodologyVersion === LEGACY_EXECUTIVE_METHODOLOGY;
    const scoreMap = legacy ? legacyScoreMap : calibratedScoreMap;
    const protection = legacy ? avg(scoreMap.protection[answers.protection], scoreMap.itOwner[answers.itOwner]) : scoreMap.protection[answers.protection];
    const continuity = scoreMap.backup[answers.backup];
    const identity = scoreMap.mfa[answers.mfa];
    const response = legacy ? avg(scoreMap.afterHours[answers.afterHours], scoreMap.itOwner[answers.itOwner], scoreMap.ai[answers.aiGovernance]) : Math.round(scoreMap.afterHours[answers.afterHours] * 0.6 + scoreMap.ai[answers.aiGovernance] * 0.25 + scoreMap.itOwner[answers.itOwner] * 0.15);
    const overall = avg(protection, continuity, identity, response);

    const areas = [
      { key: 'protection', label: 'Proteção do ambiente', score: protection },
      { key: 'continuity', label: 'Dados e continuidade', score: continuity },
      { key: 'identity', label: 'Contas e acessos', score: identity },
      { key: 'response', label: 'Resposta e governança', score: response },
    ].sort((a, b) => a.score - b.score);

    const priorities = [
      answers.backup !== 'tested'
        ? {
            area: 'Dados e continuidade',
            score: continuity,
            title: 'Confirmar se a empresa consegue recuperar os dados quando precisar',
            why: answers.backup === 'none'
              ? 'Sem um processo claro de backup, uma falha, exclusão indevida ou ransomware pode transformar um incidente técnico em paralisação e perda de informação.'
              : answers.backup === 'unknown' ? 'A resposta não confirma o processo de cópia ou os testes de recuperação; primeiro é preciso esclarecer o cenário.' : 'Há informação sobre cópias, mas a resposta não confirma a recuperação. Verificar o último teste antes de concluir que ele não existe.',
            action: 'Revisar quais informações são essenciais, onde estão as cópias e quando foi realizado o último teste de recuperação.',
            reference: 'CIS Control 11 · Data Recovery',
          }
        : null,
      answers.afterHours !== 'yes'
        ? {
            area: 'Resposta e governança',
            score: response,
            title: 'Definir quem pode agir quando um problema acontece fora do expediente',
            why: 'Incidentes não seguem horário comercial. Se ninguém puder agir quando o problema começa, a empresa pode perder horas importantes antes de conter o impacto e iniciar a recuperação.',
            action: 'Definir quem recebe o primeiro alerta, quem toma a decisão inicial e como esse contato acontece à noite, em feriados ou fins de semana.',
            reference: 'CIS Control 17 · Incident Response Management',
          }
        : null,
      answers.mfa !== 'yes'
        ? {
            area: 'Contas e acessos',
            score: identity,
            title: 'Reforçar a proteção das contas mais importantes',
            why: 'Uma conta de e-mail, financeiro ou administração comprometida pode abrir caminho para fraude, alteração de pagamentos e acesso a outras informações da empresa. Uma segunda confirmação reduz esse risco.',
            action: 'Priorizar uma segunda confirmação de acesso em e-mail, sistemas administrativos, financeiro e contas com maior privilégio.',
            reference: 'CIS Control 6 · Access Control Management',
          }
        : null,
      answers.protection !== 'monitored'
        ? {
            area: 'Proteção do ambiente',
            score: protection,
            title: 'Entender se a proteção dos computadores é apenas preventiva ou também acompanhada',
            why: 'Uma proteção básica pode bloquear ameaças conhecidas, mas um comportamento suspeito que passe pela primeira barreira pode continuar ativo sem que ninguém perceba ou investigue rapidamente.',
            action: 'Validar se há visão central dos computadores, alertas e alguém responsável por analisar os casos relevantes.',
            reference: 'CIS Control 10 · Malware Defenses',
          }
        : null,
      answers.aiGovernance === 'open' || answers.aiGovernance === 'unknown'
        ? {
            area: 'Resposta e governança',
            score: response,
            title: 'Criar uma regra simples para o uso de Inteligência Artificial',
            why: 'Sem orientação, informações internas podem ser enviadas a ferramentas de IA sem que a empresa perceba o risco de exposição ou tratamento de dados pessoais.',
            action: 'Definir ferramentas permitidas, tipos de informação que não devem ser enviados e quem pode orientar dúvidas dos colaboradores.',
            reference: 'ANPD · Radar Tecnológico sobre IA Generativa',
          }
        : null,
    ]
      .filter(Boolean)
      .sort((a, b) => (a?.score ?? 100) - (b?.score ?? 100))
      .slice(0, 3) as Array<{
        area: string;
        score: number;
        title: string;
        why: string;
        action: string;
        reference: string;
      }>;

    const evidenceCandidates = [
      answers.protection !== 'monitored' || answers.mainConcern === 'invasion'
        ? {
            icon: 'ransomware',
            title: 'Ransomware costuma significar mais do que o valor de um resgate',
            copy: 'No DBIR 2025 da Verizon, ransomware apareceu em 44% das violações analisadas. Para o negócio, o efeito pode incluir parada, recuperação de sistemas e perda de produtividade.',
            source: 'Verizon · 2025 Data Breach Investigations Report',
            href: 'https://www.verizon.com/business/resources/reports/dbir/',
          }
        : null,
      answers.backup !== 'tested'
        ? {
            icon: 'backup',
            title: 'Ter backup e conseguir recuperar são coisas diferentes',
            copy: 'O NIST recomenda verificar a integridade dos dados de backup antes da restauração. Um teste de recuperação ajuda a descobrir falhas antes de uma emergência.',
            source: 'NIST CSF 2.0 · Small Business Quick-Start Guide',
            href: 'https://www.nist.gov/publications/nist-cybersecurity-framework-20-small-business-quick-start-guide',
          }
        : null,
      answers.mfa !== 'yes'
        ? {
            icon: 'identity',
            title: 'Contas continuam sendo uma porta frequente para incidentes',
            copy: 'No DBIR 2025, abuso de credenciais representou 22% dos vetores conhecidos de acesso inicial. Contas importantes protegidas apenas por senha merecem atenção.',
            source: 'Verizon · 2025 Data Breach Investigations Report',
            href: 'https://www.verizon.com/business/resources/reports/dbir/',
          }
        : null,
      answers.afterHours !== 'yes'
        ? {
            icon: 'response',
            title: 'Tempo de resposta também é parte do impacto',
            copy: 'O NIST trata Responder e Recuperar como funções centrais da segurança e recomenda responsabilidades definidas. Se ninguém puder agir fora do expediente, a resposta pode começar mais tarde.',
            source: 'NIST CSF 2.0 · Small Business Quick-Start Guide',
            href: 'https://www.nist.gov/publications/nist-cybersecurity-framework-20-small-business-quick-start-guide',
          }
        : null,
      answers.aiGovernance === 'open' || answers.aiGovernance === 'unknown'
        ? {
            icon: 'ai',
            title: 'IA também pode envolver dados que a empresa precisa proteger',
            copy: 'A ANPD destaca possíveis ameaças à privacidade e à proteção de dados no uso de IA generativa. Regras simples ajudam a evitar o envio indevido de informações internas.',
            source: 'ANPD · Radar Tecnológico sobre IA Generativa',
            href: 'https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-lanca-versao-ingles-rt-ingles',
          }
        : null,
    ].filter(Boolean).slice(0, 3) as Array<{
      icon: string;
      title: string;
      copy: string;
      source: string;
      href: string;
    }>;

    return {
      methodologyVersion,
      overall,
      areas,
      priorities,
      evidence: evidenceCandidates,
      impact: impactLabel(answers.operationalImpact),
      impactLead: impactLead(answers.operationalImpact),
      recoveryImpact: recoveryImpactText(answers.backup),
      responseImpact: responseImpactText(answers.afterHours),
    };
}
