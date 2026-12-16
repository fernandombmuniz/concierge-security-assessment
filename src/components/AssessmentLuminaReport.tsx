import {ContinuityReference} from './ContinuityReference';
import {DecisionPages} from './DecisionPages';
import {insight} from '../lib/decision-reading';
import { Orbit } from './Orbit';
import { diagnosticEditorial } from '../../supabase/functions/_shared/diagnostic-editorial.ts';
import type { ReactNode } from 'react';
import type { AssessmentReportModel, ReportChapter, ReportControl } from '../lib/assessment-report';
import { LGPD_URL, INCIDENT_URL, stateLabels, reportNarrative, prioritizedControls } from '../lib/assessment-report';
import '../assessment-report.css';
export function assessmentScoreColor(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '#9ab9d1';
  const stops = [[0, '#e65b55'], [33, '#ef7545'], [50, '#72c7ef'], [75, '#3cc7bd'], [100, '#35cf83']] as const;
  const score = Math.max(0, Math.min(100, value));
  const upper = stops.findIndex(([at]) => at >= score);
  if (upper <= 0) return stops[0][1];
  const [lo, from] = stops[upper - 1]!; const [hi, to] = stops[upper]!;
  const mix = (score - lo) / (hi - lo);
  return `rgb(${[1, 3, 5].map(i => Math.round(parseInt(from.slice(i, i + 2), 16) * (1 - mix) + parseInt(to.slice(i, i + 2), 16) * mix)).join(', ')})`;
}
function Page({ model, title, kicker, sub, children, className = '' }: { model: AssessmentReportModel; title: string; kicker: string; sub?: string; children: ReactNode; className?: string }) {
  return <section className={`al-page ${className}`} data-pdf-page="true"><header className="al-top"><span>CONCIERGE SEGURANÇA DIGITAL</span><span>{model.mode === 'executive' ? 'DIAGNÓSTICO EXECUTIVO' : 'DIAGNÓSTICO DE SEGURANÇA E CONTINUIDADE'}</span></header><div className="al-heading"><span className="al-label">{kicker}</span><h2>{title}</h2>{sub && <p>{sub}</p>}</div><div className="al-body">{children}</div><footer className="al-footer"><span>{model.company}</span><span>Concierge Segurança Digital</span></footer></section>;
}
function Field({ label, children }: { label: string; children: ReactNode }) { return <section className="al-field"><b>{label}</b>{children}</section>; }
function Source({label,url}:{label:string;url:string}){return <a className="al-source" href={url} target="_blank" rel="noreferrer">Referência: {label}</a>;}
function Evidence({control}:{control:ReportControl}) {
 const categories:Record<string,string>={backup:"PR.DS-11",restore:"PR.DS-11",isolation:"PR.DS-11",mfa:"PR.AA",monitoring:"DE.CM",inventory:"ID.AM",owner:"GV.RR",ai:"GV.PO",incident:"RS.MA","after-hours":"RS.MA",firewall:"PR.IR",endpoint:"PR.PS"};
 const category=insight(control).ref||categories[control.id]||(control.area==="Contas e acessos"?"PR.AA":control.area==="Internet e rede"?"PR.IR":"");
 return <div className="scene-evidence"><b>Evidência a validar</b> · {control.evidence} <a href="https://doi.org/10.6028/NIST.CSWP.29" target="_blank" rel="noreferrer">NIST CSF 2.0 {category}</a></div>
}
function Closing({model:m}:{model:AssessmentReportModel}){
 const r=reportNarrative(m);
 const first=r.priorities[0]||r.favorable[0];
 return <section className="v-meet">
 <div><small>CONCIERGE EXPERIENCE · 30 MINUTOS</small>
 <h2>{first?insight(first).question:'Que proteção sua empresa quer preservar?'}</h2>
 <p>Vamos identificar juntos o que já funciona, qual serviço depende dessa proteção e quem pode tomar a primeira decisão.</p></div>
 <div><small>NA CONVERSA COM SUA EQUIPE</small>
 {(r.priorities.length?r.priorities:r.favorable.slice(0,3)).map((c,i)=><p key={c.id}><strong>0{i+1} · {insight(c).title}</strong> {insight(c).answer}</p>)}
 <a href="https://wa.me/5581981486452">Conversar com a Concierge</a>
 <p>Você não precisa preparar documentos.</p></div></section>
}
function OperatingContext({model:m}:{model:AssessmentReportModel}){
 const connections=m.connections?.filter(x=>['sites','capacity','edge','remote','isolation','recovery','coverage','contradiction'].includes(x.id))||[];
 const networkFacts=m.details.find(g=>g.title==='Internet e rede')?.rows.filter(([label])=>/^(Link \d|Acesso de fora da rede|Segmentação)/.test(label)).map(([label,value])=>`${label}: ${value}`).join(' · ');
 const network=m.controls.find(c=>c.id==='firewall');const networkEditorial=diagnosticEditorial('firewall',network?.state||'unknown',network?.informed||'');
 return <Page className="al-v7-operating" model={m} kicker="05 / CONTEXTO PARA O APROFUNDAMENTO" title="Relacionar a estrutura existente à continuidade" sub={m.operatingContext||'Porte, operação e dependências informadas.'}>
 <article className="al-panel" data-report-block="true"><span className="al-label">INTERNET E REDE</span><h3>{m.equipment||'Equipamentos a esclarecer'}</h3><p>{network?.informed}</p><p className="al-v7-network-facts">{networkFacts}</p><p>{networkEditorial.meaning}</p><Source label={networkEditorial.reference} url={networkEditorial.url}/></article>
 {connections.length>0&&<div className={`al-v7-columns ${connections.length===1?'al-v7-single':''}`} data-report-block="true">{connections.slice(0,2).map(c=><article className="al-panel" key={c.id}><h3>{c.title}</h3><p>{c.basis} {c.meaning}</p><Source label={c.reference} url={c.url}/></article>)}</div>}
 </Page>;
}
export default function AssessmentLuminaReport({model:m,chapter,all=false}:{model:AssessmentReportModel;chapter:ReportChapter;all?:boolean}){
 if(all)return <DecisionPages m={m}/>;
 const reading=reportNarrative(m);
 const show=(c:ReportChapter)=>all||chapter===c;
 return <div className={`assessment-lumina al-editorial al-v7 ${m.mode==='executive'?'al-executive-editorial':'al-full-editorial'}`} data-lumina-assessment="true" data-reading={all ? undefined : chapter}>
 {!all&&(['overview','impact','findings'].includes(chapter)||(m.mode==='executive'&&chapter==='details'))&&(
   <Orbit model={m} chapter={chapter} {...(chapter==='overview'?{}:{renderDetail:(control:ReportControl)=>{
     const editorial=diagnosticEditorial(control.id,control.state,control.informed);
     const family=['backup','restore','isolation'].includes(control.id)?'recovery':['mfa','shared','offboarding'].includes(control.id)?'identity':['incident','after-hours','monitoring'].includes(control.id)?'response':control.id;
     const relation=control.state==='attention'?m.connections?.find(c=>c.id===family||(control.id==='mfa'&&c.id==='remote')||(['endpoint','endpoint-response'].includes(control.id)&&c.id==='capacity')||(control.id==='firewall'&&c.id==='edge')||(control.id==='isolation'&&c.id==='isolation')):undefined;
     if(control.state==='not-applicable')return <><h2>{control.title}</h2><p>{control.informed}</p><p>Este controle ficou fora da análise pelo uso declarado.</p></>;
     if(chapter==='details') return <>
       <h2>{control.title}</h2><p>{control.informed}</p>
       <Evidence control={control}/><hr/><small>Referência técnica</small>
       <p>{editorial.gain}</p><Source label={editorial.reference} url={editorial.url}/>
     </>;
     if(chapter==='impact')return <>
       <h2>{relation?.question||insight(control).question}</h2>
       <p><strong>{stateLabels[control.state]}</strong> · {control.informed}</p>
       <p>{relation?.meaning||(control.state==='attention'?insight(control).impact:editorial.meaning)}</p>
     </>;
     return <><h2>{control.title}</h2><p>{control.action}</p><hr/>
       <small>Como a Concierge contribui</small><p>{editorial.help}</p>
       {m.mode==='full'&&<><Evidence control={control}/><Source label={editorial.reference} url={editorial.url}/></>}
     </>;
   }})}/>
 )}
 {m.mode==='full'&&show('details')&&<OperatingContext model={m}/>}
 {show('impact')&&<ContinuityReference model={m}/>}
 {(show('actions'))&&<Closing model={m}/>}
 </div>;
}