import { Intro } from "../components/Stage";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronDown, LoaderCircle } from "lucide-react";
import { startAssessment } from "../lib/assessment.functions";
import {
  clearSession,
  readAttribution,
  resetAttribution,
  saveSession,
} from "../lib/assessment-session";
import { clearPreviousRespondentState } from "../storage";

export default function LandingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [full, selectFull] = useState(false);
  const [consent, setConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const [entryReady, setEntryReady] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const publicRef = searchParams.get("ref");
  const publicSource = searchParams.get("src");
  const isPublicEntry = Boolean(publicRef || publicSource);

  useEffect(() => {
    if (isPublicEntry) {
      clearPreviousRespondentState();
      clearSession();
      resetAttribution(publicRef, publicSource);
    }

    setEntryReady(true);
  }, [isPublicEntry, publicRef, publicSource]);

  const start = async () => {
    if (!consent || starting) return;

    setStarting(true);
    clearPreviousRespondentState();
    clearSession();

    if (isPublicEntry) {
      resetAttribution(publicRef, publicSource);
    }

    const { ref, source } = readAttribution();

    try {
      const [session] = await Promise.all([
        startAssessment({ data: { ref, source, consent: true } }),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);

      saveSession({
        ...session,
        ref,
        source,
        consentAt: new Date().toISOString(),
      });

      sessionStorage.setItem("concierge-assessment-route-transition", "1");
      navigate("/diagnostico", { replace: true });
    } catch (error) {
      console.error("Falha ao iniciar assessment:", error);
      alert(
        "Não foi possível iniciar o diagnóstico neste momento. Verifique sua conexão e tente novamente.",
      );
      setStarting(false);
    }
  };

  if (!entryReady) {
    return <main className="min-h-screen bg-[#07101f]" />;
  }
  return (
    <Intro mode={full ? "Completo · 5 min" : undefined} choose={() => selectFull(!full)}>
      <div>
        {" "}
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-cyan-500"
          />
          <span className="text-sm leading-6 text-slate-300">
            Li e estou ciente de que as informações serão usadas para gerar este diagnóstico e
            apoiar o acompanhamento comercial. Evite informar senhas, documentos pessoais ou dados
            sensíveis.
          </span>
        </label>
        <div className="mt-4 border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={() => setPrivacyOpen((current) => !current)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200"
          >
            Ver detalhes sobre privacidade
            <ChevronDown
              size={17}
              className={privacyOpen ? "rotate-180 transition-transform" : "transition-transform"}
            />
          </button>

          {privacyOpen && (
            <div className="mt-4 grid gap-4 text-sm leading-6 text-slate-400 sm:grid-cols-2">
              <div>
                <b className="text-slate-200">Finalidade</b>
                <p className="mt-1">
                  Gerar o diagnóstico, o resultado e permitir o acompanhamento da equipe
                  responsável.
                </p>
              </div>
              <div>
                <b className="text-slate-200">Retenção</b>
                <p className="mt-1">
                  Rascunhos por até 7 dias, diagnósticos concluídos por até 15 dias e link interno
                  por até 5 dias.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 mt-6 flex justify-end">
        <button
          type="button"
          disabled={!consent || starting}
          onClick={start}
          className="inline-flex min-w-[285px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-[0_14px_38px_rgba(13,148,136,.20)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {starting ? <LoaderCircle size={18} className="animate-spin" /> : null}
          {starting ? "Preparando..." : "Iniciar diagnóstico técnico"}
          {!starting && <ArrowRight size={18} />}
        </button>
      </div>
    </Intro>
  );
}
