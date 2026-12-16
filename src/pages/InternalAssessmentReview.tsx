import { AssessmentJourney } from '../components/AssessmentJourney';
import { Stage } from '../components/Stage';
import { downloadFullAssessmentReport } from '../lib/executive-report-download';
import { downloadInternalBriefingPdf } from '../lib/internal-briefing-pdf';
import { useMemo, useRef, useState } from 'react';
import AssessmentLuminaReport from '../components/AssessmentLuminaReport';
import { buildFullAssessmentReport, buildExecutiveAssessmentReport } from '../lib/assessment-report';
import { calculateExecutiveResult, EXECUTIVE_METHODOLOGY, type ExecutiveAnswers } from '../lib/executive-assessment-model';
import { scoreAssessment } from '../scoring';
import { generateAssessmentPdf, sanitizePdfFileName } from '../lib/report-pdf';
import { downloadExecutiveReport } from '../lib/executive-report-download';
import { buildInternalNotificationEmail, internalEmailFieldSchema } from '../../supabase/functions/assessment-api/internal-email';
import { fullScenario, executiveScenario, scenarioLabels, type ReviewScenario } from '../review/scenarios';
import type { AssessmentData } from '../types';
import '../review/internal-review.css';

const KEY = 'concierge-internal-review-v1';
type ReviewState = { mode: 'executive' | 'full'; scenario: ReviewScenario; full: AssessmentData; executive: ExecutiveAnswers };
function loadReview(): ReviewState {
  const fallback: ReviewState = { mode: 'executive', scenario: 'attention', full: fullScenario('attention'), executive: executiveScenario('attention') };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as ReviewState | null;
    return saved && ['executive', 'full'].includes(saved.mode) && saved.full && saved.executive ? saved : fallback;
  } catch { return fallback; }
}
export default function InternalAssessmentReview() {
  const [state, setState] = useState(loadReview);
  const [tab, setTab] = useState<'report' | 'email' | 'journey'>('report');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);
  const update = (next: ReviewState) => { setState(next); localStorage.setItem(KEY, JSON.stringify(next)); };
  const executive = state.mode === 'executive';
  const fullResult = useMemo(() => scoreAssessment(state.full), [state.full]);
  const executiveResult = useMemo(() => calculateExecutiveResult(state.executive), [state.executive]);
  const model = useMemo(() => executive ? buildExecutiveAssessmentReport(state.executive, executiveResult, {name:'Executivo de contas · Prévia',email:'executivo@example.com'}) : buildFullAssessmentReport(state.full, {name:'Executivo de contas · Prévia',email:'executivo@example.com'}), [executive, state.executive, state.full, executiveResult]);
  const answers = (executive ? state.executive : state.full) as unknown as Record<string, unknown>;
  const fields = internalEmailFieldSchema(executive);
  const result = executive ? executiveResult : fullResult;
  const email = useMemo(() => {
    const r = executive ? {
      overallScore: executiveResult.overall, endpointScore: executiveResult.areas.find(a => a.key === 'protection')?.score,
      continuityScore: executiveResult.areas.find(a => a.key === 'continuity')?.score, identityScore: executiveResult.areas.find(a => a.key === 'identity')?.score,
      networkScore: executiveResult.areas.find(a => a.key === 'response')?.score,
      findings: executiveResult.priorities.map(p => ({ title: p.title, situation: p.why })), methodologyVersion: EXECUTIVE_METHODOLOGY,
    } : { ...fullResult, overallScore: fullResult.overall, scoringSnapshot: fullResult };
    return buildInternalNotificationEmail({ executive, answers, calculated: r, manager: { name: 'Executivo de contas · Prévia', email: 'executivo@example.com' }, reportUrl: null, assessment: { id: 'PREVIA-LOCAL-SEM-REGISTRO', company_name: model.company, overall_score: model.score, endpoint_score: executive ? r.endpointScore : fullResult.scores.endpoint, continuity_score: executive ? r.continuityScore : fullResult.scores.backup, identity_score: executive ? r.identityScore : fullResult.scores.identity, network_score: executive ? r.networkScore : fullResult.scores.network, coverage_percent: executive ? 100 : fullResult.completeness, methodology_version: executive ? EXECUTIVE_METHODOLOGY : 'v5.1-technical-operational', source_ref: 'Prévia local' } });
  }, [state, model, fullResult, executiveResult]);
  if (!import.meta.env.DEV) return null;
  function setAnswer(key: string, value: unknown) {
    if (executive) { update({ ...state, executive: { ...state.executive, [key]: value } }); return; }
    const next = structuredClone(state.full) as AssessmentData & Record<string, unknown>;
    if (['link0', 'link1'].includes(key)) { const i = key === 'link0' ? 0 : 1; next.links[i] = { speedMbps: Number(value) || 0 }; }
    else if (key === 'endpointCount') { next.endpointCount = Number(value); next.devices = Number(value); }
    else if (key === 'firewallLevel') {
      next.firewallLevel = value as AssessmentData['firewallLevel'];
      next.firewallThreatPrevention = value === 'none' || value === 'isp' ? 'no' : value === 'router' || value === 'utm' ? 'partial' : value === 'ngfw' || value === 'managed_ngfw' ? 'yes' : 'unknown';
    } else next[key] = typeof state.full[key as keyof AssessmentData] === 'number' || ['backupVolumeGb', 'vlans', 'itTeamSize'].includes(key) ? Number(value) : value;
    update({ ...state, full: next });
  }
  async function download() {
    setBusy(true); setMessage('');
    try {
      if (executive) await downloadExecutiveReport(model);
      else if (reportRef.current) await generateAssessmentPdf(reportRef.current, { companyName: model.company, fileName: `concierge-security-assessment-${sanitizePdfFileName(model.company)}.pdf` });
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível gerar o PDF.'); }
    finally { setBusy(false); }
  }
  return <main className="internal-assessment-review"><header className="review-toolbar"><div><b>Revisão interna do Assessment</b><p>Somente desenvolvimento. Cenários locais, sem gravação no banco ou envio de e-mail.</p></div><div className="review-controls"><label>Diagnóstico<select aria-label="Diagnóstico" value={state.mode} onChange={e => update({ ...state, mode: e.target.value as ReviewState['mode'] })}><option value="executive">Executivo · 2 minutos</option><option value="full">Completo · 5 minutos</option></select></label><label>Cenário<select aria-label="Cenário" value={state.scenario} onChange={e => { const scenario = e.target.value as ReviewScenario; update({ ...state, scenario, executive: executiveScenario(scenario), full: fullScenario(scenario) }); }} >{Object.entries(scenarioLabels).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label><button onClick={() => setEditing(!editing)}>{editing ? 'Fechar respostas' : 'Editar respostas'}</button><button onClick={() => setTab('journey')}>Experiência interativa</button><button onClick={() => setTab('report')}>Relatório</button><button onClick={() => setTab('email')}>E-mail interno</button><button disabled={busy} onClick={() => { setBusy(true); void downloadInternalBriefingPdf(email.html, model.company).catch(() => setMessage('Falha ao gerar briefing interno.')).finally(() => setBusy(false)); }}>Baixar briefing interno PDF</button><button disabled={busy} onClick={() => void download()}>{busy ? 'Gerando PDF…' : 'Baixar PDF'}</button><button onClick={() => { localStorage.removeItem(KEY); setState({ mode: state.mode, scenario: 'attention', full: fullScenario('attention'), executive: executiveScenario('attention') }); }}>Restaurar exemplo</button></div><p>As edições ficam salvas apenas nesta prévia do navegador. Nota atual: {result.overall ?? 'Não avaliado'}. O PDF usa o mesmo componente e exportador do cliente.</p>{message && <p role="alert">{message}</p>}</header>{editing && <aside className="review-editor">{fields.map(f => { const linkIndex = f.key === 'link0' ? 0 : f.key === 'link1' ? 1 : -1; const value = linkIndex >= 0 ? state.full.links[linkIndex]?.speedMbps ?? '' : answers[f.key] ?? ''; return <label key={f.key}>{f.question}{f.key==='edgeEquipment' ? <select multiple value={Array.isArray(value)?value:[]} onChange={e=>setAnswer(f.key,Array.from(e.target.selectedOptions,o=>o.value))}>{Object.entries(f.options||{}).map(([v,label])=><option value={v} key={v}>{label}</option>)}</select> : f.options ? <select value={String(value)} onChange={e => setAnswer(f.key, e.target.value)}>{Object.entries(f.options).map(([v, label]) => <option value={v} key={v}>{label}</option>)}</select> : <input value={String(value)} onChange={e => setAnswer(f.key, e.target.value)} />}</label>; })}</aside>}{tab === 'journey' ? <Stage label={executive?'Resultado executivo':'Resultado completo'}><AssessmentJourney key={state.mode} model={model} syncHash={false} busy={busy} onDownload={()=>{setBusy(true);void (executive?downloadExecutiveReport(model):downloadFullAssessmentReport(model)).catch(e=>setMessage(String(e))).finally(()=>setBusy(false));}}/></Stage> : tab === 'email' ? <section className="review-email"><h2>{email.subject}</h2><p>Prévia do conteúdo real. Não cria token de acesso nem envia mensagens.</p><iframe title="Prévia do e-mail interno" sandbox="" srcDoc={email.html} /></section> : <div ref={reportRef}><AssessmentLuminaReport model={model} chapter="overview" all /></div>}</main>;
}
