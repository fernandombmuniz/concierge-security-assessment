import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, Loader2, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Orbit } from './Orbit';
import { AssessmentCompletion } from './AssessmentCompletion';
import { reportNarrative, stateLabels, type AssessmentReportModel, type ReportControl } from '../lib/assessment-report';
import { insight } from '../lib/decision-reading';
import { controlOutcome, controlDecision } from '../lib/control-reading';
import { diagnosticEditorial } from '../../supabase/functions/_shared/diagnostic-editorial';
import './assessment-journey.css';
import { moveAssessmentScene } from '../lib/assessment-motion';

const allChapters = [
  {key:'overview',label:'Visão geral',next:'Interpretar os controles'},
  {key:'findings',label:'Leitura dos controles',next:'Explorar as relações'},
  {key:'connections',label:'Conexões do ambiente',next:'Entender as prioridades'},
  {key:'priorities',label:'Prioridades',next:'Preparar a conversa'},
  {key:'actions',label:'Próximos passos',next:'Concluir diagnóstico'},
  {key:'completion',label:'Conclusão',next:'Rever resultados'},
] as const;
export type JourneyChapter = typeof allChapters[number]['key'];
export function chaptersFor(mode:AssessmentReportModel['mode']){
  return mode==='full'?allChapters:allChapters.filter(c=>c.key!=='connections');
}
const state=(c:ReportControl)=>stateLabels[c.state];
const reference=(c:ReportControl)=><a className="v15-reference" href={c.url} target="_blank" rel="noreferrer">{c.reference} <ArrowUpRight size={14}/></a>;
const block=(label:string,content:ReactNode)=><div className="v15-block"><h3>{label}</h3><p>{content}</p></div>;
const notApplicable=(c:ReportControl)=><><h2>{c.title}</h2><p>{c.informed}</p>{block('Situação','Fora da avaliação pelo uso declarado. A revisão só é necessária se esse cenário mudar.')}</>;
const classification=(c:ReportControl)=>c.state==='unknown'?'Validação técnica':c.state==='confirmed'?'Preservar e verificar':['backup','restore','isolation','mfa','firewall','threat','endpoint','protection','inventory','vulnerability','owner','shared','offboarding'].includes(c.id)?'Fundamento a validar':'Evolução operacional';
/** Selected declared facts, not a second risk score or an inferred topology. */
const controlFacts:Record<string,string[]> = {
 firewall:['Licença ativa','Administração','Segmentação da rede'],
 threat:['Licença ativa','Monitoramento'],
 monitoring:['Administração','Relatórios'], reporting:['Monitoramento','Administração'],
 endpoint:['Computadores / notebooks','Gestão'], 'endpoint-response':['Gestão','Rotina de segurança'],
 inventory:['Computadores / notebooks','Servidores'], vulnerability:['Atualizações automáticas','Administradores locais'],
 backup:['Local dos dados','Faixa de volume'], restore:['Responsável','Parada tolerada'], isolation:['Faixa de volume','Responsável'],
 mfa:['Acesso de fora da rede','Usuários remotos'], shared:['Administradores locais','Proteção de e-mail'],
 offboarding:['Equipe interna de TI','Rotina de segurança'], incident:['Incidente anterior','Sistemas críticos'],
 'after-hours':['Equipe interna de TI','Rotina de segurança'], ai:['Dados sensíveis','Proteção de e-mail'],
};
function additionalContext(m:AssessmentReportModel,c:ReportControl){
 if(m.mode!=='full')return '';
 const wanted=controlFacts[c.id]||[];
 return m.details.flatMap(g=>g.rows)
   .filter(([label,value])=>wanted.includes(label)&&value&&!/^(não informado|não sei informar|desconhecido|não coletado)/i.test(value))
   .slice(0,2).map(([label,value])=>label+': '+value).join(' • ');
}
function ControlReading({model:m,control:c}:{model:AssessmentReportModel;control:ReportControl}){
 const [technical,setTechnical]=useState(false);
 const context=additionalContext(m,c);
 const ref=insight(c).ref;
 if(c.state==='not-applicable')return <>{notApplicable(c)}<div className="v15-refs">{reference(c)}</div></>;
 return <>
  <h2>{c.title}</h2>
  <p className="v15-declared">Resposta: {insight(c).answer}{context&&<span className="v15-related-facts">{context}</span>}</p>
  {technical?<>{block('O que permite confirmar',c.evidence)}{block('Pergunta para a equipe',insight(c).question)}</>:<>
    {block('O que isso significa',c.impact)}
    {block(c.state==='unknown'?'O que esclarecer com a equipe':c.state==='confirmed'?'O que preservar e verificar':'O que revisar',c.action)}
  </>}
  <div className="v16-sources">
    <small>Referências técnicas</small>
    <div className="v15-refs">{ref&&<a className="v15-reference" href="https://doi.org/10.6028/NIST.CSWP.29" target="_blank" rel="noreferrer">NIST CSF 2.0 · {ref} <ArrowUpRight size={14}/></a>}{c.id!=='owner'&&reference(c)}</div>
  </div>
  <button type="button" className="v15-text-button v16-technical" aria-expanded={technical} onClick={()=>setTechnical(x=>!x)}>{technical?'Voltar à interpretação':'Ver como validar este controle'} <ArrowRight size={16}/></button>
 </>;
}
function Pager({index,total,setIndex}:{index:number;total:number;setIndex:(n:number)=>void}){
 return <div className="v15-pager" aria-label="Navegação entre análises"><button type="button" disabled={index===0} onClick={()=>moveAssessmentScene(true,()=>setIndex(index-1))} aria-label="Anterior"><ChevronLeft size={22}/></button><span>{String(index+1).padStart(2,'0')} / {String(total).padStart(2,'0')}</span><button type="button" disabled={index===total-1} onClick={()=>moveAssessmentScene(false,()=>setIndex(index+1))} aria-label="Próximo"><ChevronRight size={22}/></button></div>;
}
function Priorities({model:m}:{model:AssessmentReportModel}){
 const r=reportNarrative(m), items=r.priorities.length?r.priorities:r.favorable;
 const [selected,setSelected]=useState(0);
 const i=Math.min(selected,Math.max(0,items.length-1)),c=items[i];
 const e=c&&diagnosticEditorial(c.id,c.state,c.informed);
 return <section className="v15-editorial v15-priorities">
  <div className="v15-scene-lead"><small>Prioridades · {m.concern}</small><h1>{r.priorities.length?'Por onde começar?':'Preserve o que funciona.'}</h1><p>{r.priorities.length?'A ordem considera a preocupação informada, as condições declaradas e as dependências entre controles.':'As respostas não acionaram uma lacuna nesta seleção. Valide periodicamente a cobertura.'}</p>
   <div className="v15-path" aria-label="Selecione uma prioridade">{items.map((k,n)=><button type="button" key={k.id} aria-pressed={n===i} onClick={()=>setSelected(n)}><b>{String(n+1).padStart(2,'0')}</b><span>{insight(k).title}<small>{classification(k)}</small></span><ArrowRight size={19}/></button>)}</div>
  </div>
  {c&&e?<article className="v15-editorial-body v15-reveal" key={c.id}><span className={'v15-state '+c.state}>{state(c)}</span><h2>{c.title}</h2>
   {block('Resultado que buscamos',controlOutcome(c))}
   {block('Decisão da empresa',controlDecision(c))}
   {block('Como a Concierge contribui',e.help)}

  </article>:<article className="v15-editorial-body"><h2>Comece pela validação</h2><p>As respostas disponíveis não permitem ordenar controles. Confirme a estrutura com sua equipe antes de decidir.</p></article>}
 </section>;
}
const contextLabels=['Computadores','Unidades','Internet'];
function Connections({model:m}:{model:AssessmentReportModel}){
 const connections=m.connections||[];
 const [index,setIndex]=useState(0);
 const [expanded,setExpanded]=useState(false);
 const visible=expanded?connections:connections.slice(0,3);
 const c=visible[index];
 const changeView=()=>{setExpanded(x=>!x);setIndex(0)};
 return <section className="v15-editorial v15-connections">
 <div className="v15-scene-lead"><small>Estrutura declarada · Diagnóstico completo</small><h1>Como os controles se conectam?</h1><p>{connections.length?'Veja as relações mais relevantes para a preocupação informada e como os controles se complementam.':'Estas respostas ajudam a contextualizar a estrutura de proteção.'}</p>
 <div className="v15-context-facts">{m.facts.filter(f=>contextLabels.includes(f.label)).map(f=><div key={f.label}><small>{f.label}</small><b>{f.value}</b></div>)}{m.equipment&&<div className="v16-equipment"><small>Estrutura da borda</small><b>{m.equipment}</b></div>}</div>
 {visible.length>1&&<Pager index={index} total={visible.length} setIndex={setIndex}/>}
 {connections.length>3&&<button type="button" className="v15-text-button" onClick={changeView}>{expanded?'Voltar às principais relações':'Explorar todas as '+connections.length+' relações'}</button>}
 </div>
 <article className="v15-editorial-body v15-reveal" key={c?.id||'environment'}>
  {c?<><small>Relação {String(index+1).padStart(2,'0')} de {String(visible.length).padStart(2,'0')}</small><h2>{c.title}</h2>{block('O que foi informado',c.basis)}{block('Leitura conjunta',c.meaning)}{block('O que esclarecer',c.question)}<a className="v15-reference" href={c.url} target="_blank" rel="noreferrer">{c.reference} <ArrowUpRight size={14}/></a></>:<><small>Ambiente informado</small><h2>{m.equipment||'Estrutura de conectividade a confirmar'}</h2><p>{m.operatingContext||'O detalhamento dos ativos e dependências será confirmado com a equipe.'}</p>{block('Internet e proteção',m.controls.find(k=>k.id==='firewall')?.informed||'Não confirmada.')}
  {block('Computadores e alertas',m.controls.find(k=>k.id==='endpoint')?.informed||'Não confirmados.')}
  <p className="v15-subnote">{connections.length?connections.length+' relações identificadas pelas respostas. Use as setas para explorá-las.':'Não surgiram correlações específicas pelas respostas disponíveis. Valide a cobertura da estrutura existente.'}</p></>}
 </article>
 </section>;
}
function NextSteps({model:m}:{model:AssessmentReportModel}){
 const r=reportNarrative(m),agenda=r.priorities.length?r.priorities:r.favorable;
 const topics=agenda.map(c=>insight(c).title.toLocaleLowerCase('pt-BR')).join(', ');
 return <section className="v15-editorial v15-meeting">
  <div className="v15-scene-lead"><small>Concierge Experience · 30 minutos</small><h1>Vamos aprofundar seu ambiente.</h1><p>Na reunião, partimos das suas respostas. Podemos esclarecer as prioridades, validar a estrutura e demonstrar alternativas de proteção adequadas ao cenário informado.</p><a className="v15-primary v15-call" href="https://wa.me/5581981486452" target="_blank" rel="noreferrer">Agendar uma conversa <ArrowUpRight size={21}/></a><p className="v15-subnote">Não é preciso preparar documentos para a primeira conversa.</p></div>
  <article className="v15-editorial-body"><small>Pauta da conversa</small><h2>O que vamos esclarecer juntos</h2><div className="v15-agenda">
  <div><b>01</b><div><h3>Confirmar o cenário</h3><p>{topics?'Partir dos pontos identificados: '+topics+'.':'Confirmar a estrutura de TI e as informações em aberto.'}</p></div></div>
  <div><b>02</b><div><h3>Visualizar a proteção no seu ambiente</h3><p>Demonstrar no Concierge Experience como as alternativas se encaixam na estrutura existente.</p></div></div>
  <div><b>03</b><div><h3>Combinar os próximos passos</h3><p>Alinhar a sequência de validações, os responsáveis e o que precisa ser aprofundado.</p></div></div>
  </div>
  <p className="v15-subnote">{m.nextStep.outcome} A empresa autoriza as mudanças e define as prioridades; a Concierge contribui dentro do escopo acordado.</p></article>
 </section>;
}
export function JourneyDownload({onDownload,busy,disabled}:{onDownload:()=>void;busy:boolean;disabled:boolean}){
 return <button type="button" className="v15-primary v15-download" onClick={onDownload} disabled={disabled||busy}>{busy?<Loader2 className="animate-spin" size={19}/>:<Download size={19}/>}<span>{busy?'Gerando PDF…':'Baixar relatório completo'}</span></button>;
}
export function AssessmentJourney({model,onDownload,busy,disabled=false,extra,syncHash=true}:{model:AssessmentReportModel;onDownload:()=>void;busy:boolean;disabled?:boolean;extra?:ReactNode;syncHash?:boolean}){
 const chapters=chaptersFor(model.mode);
 const narrative=reportNarrative(model);
 const guide=narrative.priorities.length?narrative.priorities:narrative.favorable;
 const getChapter=():JourneyChapter=>{if(!syncHash||typeof window==='undefined')return 'overview';const key=location.hash.slice(1);if(key==='impact')return 'findings';if(key==='details')return 'findings';return chapters.find(c=>c.key===key)?.key||'overview'};
 const [chapter,setChapter]=useState<JourneyChapter>(getChapter);
 const [selectedId,setSelectedId]=useState('');
 const node=useRef<HTMLDivElement>(null);
 const currentChapter=useRef(chapter);
 useLayoutEffect(()=>{currentChapter.current=chapter},[chapter]);
 const index=Math.max(0,chapters.findIndex(c=>c.key===chapter));
 const nav=(key:JourneyChapter,controlId?:string,fromHistory=false)=>{
   const current=currentChapter.current;
   if(key===current)return;
   const backward=chapters.findIndex(c=>c.key===key)<chapters.findIndex(c=>c.key===current);
   moveAssessmentScene(backward,()=>{
     if(key===currentChapter.current)return;
     if(key!=='findings')setSelectedId('');
     else if(controlId!==undefined)setSelectedId(controlId);
     setChapter(key);
     if(syncHash&&!fromHistory)history.pushState(null,'',location.pathname+location.search+'#'+key);
   },true,true);
 };
 useEffect(()=>{if(!syncHash)return;const update=()=>nav(getChapter(),undefined,true);window.addEventListener('popstate',update);window.addEventListener('hashchange',update);return()=>{window.removeEventListener('popstate',update);window.removeEventListener('hashchange',update)}},[syncHash,model.mode]);
 // Minimum height only: anchor the navigation in the viewport without clipping
 // or making a nested scroll region. Longer accessibility content reflows normally.
 useLayoutEffect(()=>{
   const scene=node.current;if(!scene)return;
   const host=scene.parentElement;const footer=host?.querySelector<HTMLElement>('.v15-footer');
   const fit=()=>{if(window.innerWidth<1100){scene.style.minHeight='';return;}
     const available=window.innerHeight-(scene.getBoundingClientRect().top+window.scrollY)-(footer?.offsetHeight||0)-16;
     scene.style.minHeight=Math.max(0,Math.floor(available))+'px';
   };
   fit();const observer=new ResizeObserver(fit);
   for(const el of [host?.querySelector('.v15-toolbar'),footer,host?.closest('.cs')?.querySelector('.cs-head'),host?.parentElement?.querySelector('.v-status'),document.querySelector('.review-toolbar')])if(el)observer.observe(el);
   window.addEventListener('resize',fit);return()=>{observer.disconnect();window.removeEventListener('resize',fit)};
 },[chapter]);

 const next=chapters[index+1];
 const nextLabel=next?.key==='findings'?'Interpretar os controles':next?.key==='connections'?'Explorar as conexões':next?.key==='priorities'?'Conhecer as prioridades':next?.key==='actions'?'Ver próximos passos':'Concluir diagnóstico';
 return <div className={'v15-journey '+(syncHash?'v15-live':'v15-preview')} data-pdf-ignore="true">
   <div className="v15-toolbar"><nav className="result-index v15-index" aria-label="Capítulos do diagnóstico">{chapters.map(c=><button type="button" key={c.key} aria-current={chapter===c.key?'step':undefined} onClick={()=>nav(c.key)}>{c.label}{c.key==='completion'&&<CheckCircle2 size={15}/>}</button>)}</nav><div className="v15-tools">{extra}<JourneyDownload onDownload={onDownload} busy={busy} disabled={disabled}/></div></div>
   <div className="v15-scene" ref={node} data-chapter={chapter} key={chapter}>
     {chapter==='overview'&&<Orbit model={model} onExplore={id=>nav('findings',id)}/>}
     {chapter==='findings'&&<Orbit model={model} chapter="findings" initialId={selectedId} guide={guide} renderDetail={c=><ControlReading key={c.id} model={model} control={c}/>}/>}
     {chapter==='connections'&&<Connections model={model}/>}
     {chapter==='priorities'&&<Priorities model={model}/>}
     {chapter==='actions'&&<NextSteps model={model}/>}
     {chapter==='completion'&&<AssessmentCompletion model={model} onDownload={onDownload} busy={busy} disabled={disabled||busy}/>}
   </div>
   <footer className="v15-footer"><button type="button" className="v15-secondary" disabled={!index} onClick={()=>nav(chapters[index-1]!.key)}><ArrowLeft size={20}/> Voltar</button><span>{String(index+1).padStart(2,'0')} / {String(chapters.length).padStart(2,'0')}</span>{next?<button type="button" className="v15-primary v15-next" onClick={()=>nav(next.key)}>{nextLabel}<ArrowRight size={21}/></button>:<button type="button" className="v15-secondary" onClick={()=>nav('overview')}>Rever diagnóstico <ArrowRight size={20}/></button>}</footer>
 </div>;
}
