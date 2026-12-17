import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronDown, LoaderCircle } from 'lucide-react';
import { startAssessment } from '../lib/assessment.functions';
import {
  clearSession,
  readAttribution,
  resetAttribution,
  saveSession,
} from '../lib/assessment-session';
import { clearPreviousRespondentState } from '../storage';
import { Stage, Intro, moveStep } from '../components/Stage';

export default function LandingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [consent, setConsent] = useState(false);
  const [chosen,setChosen]=useState(false);
  const [starting, setStarting] = useState(false);
  const [entryReady, setEntryReady] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const publicRef = searchParams.get('ref');
  const publicSource = searchParams.get('src');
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

      sessionStorage.setItem('concierge-assessment-route-transition', '1');
      navigate('/diagnostico', { replace: true });
    } catch (error) {
      console.error('Falha ao iniciar assessment:', error);
      alert(
        'Não foi possível iniciar o diagnóstico neste momento. Verifique sua conexão e tente novamente.',
      );
      setStarting(false);
    }
  };

  if(entryReady&&!chosen)return <Intro choose={()=>moveStep(false,()=>setChosen(true))}/>;
  return <Stage label="Diagnóstico completo">
    {!entryReady ? <div role="status" className="v13-loading">Preparando seu diagnóstico…</div> : <div className="v13-intro">
      <div><button type="button" className="v13-privacy" onClick={()=>moveStep(true,()=>setChosen(false))}>← Escolher outro diagnóstico</button><small>Diagnóstico técnico · 5 minutos</small><h1>Entenda como os principais controles de segurança funcionam na prática.</h1><p>Uma avaliação de rede, computadores, continuidade, acessos e capacidade de resposta, voltada para profissionais de TI.</p></div>
      <div><h2>Ao final, você recebe</h2><ul>{['Visão consolidada dos controles e da operação','Pontos que merecem validação técnica','Próximos passos para fortalecer a proteção','Relatório personalizado para compartilhar'].map(item=><li key={item}><CheckCircle2 size={19}/>{item}</li>)}</ul>
      <label className="v13-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>Li e estou ciente de que as informações serão usadas para gerar este diagnóstico e apoiar o acompanhamento comercial. Evite informar senhas, documentos pessoais ou dados sensíveis.</span></label>
      <button type="button" className="v13-privacy" onClick={()=>setPrivacyOpen(v=>!v)} aria-expanded={privacyOpen}>Ver detalhes sobre privacidade <ChevronDown size={17}/></button>
      {privacyOpen&&<p>Finalidade: gerar o diagnóstico, o resultado e permitir o acompanhamento da equipe responsável. Retenção: rascunhos por até 7 dias, diagnósticos concluídos por até 15 dias e link interno por até 5 dias.</p>}
      <button type="button" className="v13-download" disabled={!consent||starting} onClick={start}>{starting?<LoaderCircle size={18} className="animate-spin"/>:<ArrowRight size={18}/>} {starting?'Preparando…':'Iniciar diagnóstico técnico'}</button></div>
    </div>}
  </Stage>;
}
