import { diagnosticEditorial } from '../../supabase/functions/_shared/diagnostic-editorial.ts';
import type { ReactNode } from 'react';
import type { AssessmentReportModel, ReportChapter, ReportControl } from '../lib/assessment-report';
import { LGPD_URL, INCIDENT_URL, stateLabels, reportNarrative, reportAreaState, prioritizedControls } from '../lib/assessment-report';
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
function Gauge({ value }: { value: number | null }) {
  return <div className={`al-gauge ${value===null?'al-gauge-empty':''}`}><svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="76" fill="none" stroke="#24475c" strokeWidth="10" /><circle cx="90" cy="90" r="76" fill="none" stroke={assessmentScoreColor(value)} strokeWidth="10" strokeDasharray={`${Math.max(0, Math.min(100, value ?? 0)) / 100 * 477.52} 477.52`} transform="rotate(-90 90 90)" strokeLinecap="round" /></svg><div><strong>{value === null ? 'N/D' : value}</strong><span>{value === null ? 'Não avaliado' : '/ 100'}</span></div></div>;
}
function ExecutiveDashboard({model:m}:{model:AssessmentReportModel}){
 const states=m.controls.reduce((a,c)=>({...a,[c.state]:(a[c.state]||0)+1}),{} as Record<string,number>);
 const count=(n:number,singular:string,plural:string)=>`${n} ${n===1?singular:plural}`;
 const caption=[count(states['attention']||0,'ponto de atenção','pontos de atenção'),count(states['confirmed']||0,'controle informado','controles informados'),...(states['unknown']?[count(states['unknown'],'resposta desconhecida','respostas desconhecidas')]:[])].join(' · ');
 return <div className="al-executive-dashboard" data-report-block="true"><div className="al-dashboard-score"><Gauge value={m.score}/><span>Indicador das respostas</span></div><div><div className="al-areas">{m.areas.map(a=>{const state=reportAreaState(m,a.label);return <article className={`al-state-${state}`} key={a.label}><span>{a.label}</span><h3>{stateLabels[state]}</h3><svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="4" fill="#24475c"/><rect width={a.score??0} height="4" fill="var(--al-state)"/></svg></article>;})}</div><p className="al-dashboard-caption">{caption}</p></div></div>;
}

function Source({label,url}:{label:string;url:string}){return <a className="al-source" href={url} target="_blank" rel="noreferrer">Referência: {label}</a>;}
function Priority({control:c,index,model:m}:{control:ReportControl;index:number;model:AssessmentReportModel}){
 const e=diagnosticEditorial(c.id,c.state,c.informed);const family=['backup','restore','isolation'].includes(c.id)?'recovery':['mfa','shared','offboarding'].includes(c.id)?'identity':['after-hours','incident','monitoring','endpoint-response','owner'].includes(c.id)?'response':c.id;
 const relation=m.connections?.find(x=>x.id===family);
 const relatedIds=family==='recovery'?['backup','restore','isolation']:family==='identity'?['mfa','shared','offboarding']:family==='response'?['incident','after-hours','monitoring']:[];
 const related=m.mode==='full'?m.controls.filter(x=>x.id!==c.id&&relatedIds.includes(x.id)).slice(0,2):[];
 return <Page className="al-v7-priority" model={m} kicker={`${String(index+2).padStart(2,'0')} / PRIORIDADE PARA A CONVERSA`} title={relation?.title||c.title} sub={stateLabels[c.state]}>
 <article className={`al-panel al-state-${c.state} al-v7-declaration`} data-report-block="true"><span className="al-label">O QUE VOCÊ INFORMOU</span><p>{c.informed}</p>{related.length>0&&<p className="al-v7-related">Também informado: {related.map(x=>x.informed.replace(/ Solução não informada\./g,'')).join(' ')}</p>}</article>
 <div className="al-v7-columns" data-report-block="true"><article className="al-panel"><span className="al-label">O QUE ISSO MUDA NA OPERAÇÃO</span><p>{relation?.meaning||e.meaning}</p><Source label={e.reference} url={e.url}/></article><article className="al-panel al-v7-help"><span className="al-label">COMO A CONCIERGE CONTRIBUI</span><p>{e.help}</p></article></div>
 <article className="al-panel al-v7-question" data-report-block="true"><span className="al-label">O QUE VAMOS ESCLARECER JUNTOS</span><h3>{relation?.question||e.question}</h3><p>{e.gain}</p></article>
 </Page>;
}
function Closing({model:m,number}:{model:AssessmentReportModel;number:number}){
 const reading=reportNarrative(m);const priorities=reading.priorities;
 const subjects=priorities.map(c=>c.title.replace(/^./,v=>v.toLocaleLowerCase('pt-BR'))).join('; ');
 return <Page model={m} kicker={`${String(number).padStart(2,'0')} / PRÓXIMA CONVERSA`} title="Transformar esta leitura em uma decisão bem orientada" sub="Uma conversa de 30 minutos, com sua equipe e a Concierge.">
 <article className="al-panel al-v7-help" data-report-block="true"><h3>{priorities.length?'Começar pelo que mais importa para sua operação':'Preservar o que funciona e compreender sua abrangência'}</h3><p>{priorities.length?`A conversa parte destas prioridades: ${subjects}. Relacionamos as respostas aos serviços essenciais, esclarecemos as dependências e identificamos onde o apoio especializado faz diferença.`:'As respostas descrevem controles favoráveis. A conversa aprofunda a cobertura existente, as dependências entre as proteções e as oportunidades de manter essa capacidade ao longo do tempo.'}</p><p>Você não precisa preparar documentos. Podemos começar pelo que sua equipe já conhece do ambiente e aprofundar os pontos necessários durante a reunião.</p></article>
 <div className="al-v7-columns" data-report-block="true"><article className="al-panel"><span className="al-label">O RESULTADO DA CONVERSA</span><p>Prioridades compreendidas, responsabilidades alinhadas e direção para o próximo levantamento técnico. O Concierge Experience apoia essa construção ao vivo, com os detalhes que fizerem sentido para sua empresa.</p></article><article className="al-panel al-v7-contact"><span className="al-label">AGENDE COM A CONCIERGE</span><a href="https://wa.me/5581981486452">Conversar pelo WhatsApp oficial</a><a href="mailto:concierge@concierge.seg.br">concierge@concierge.seg.br</a><a href="tel:+558131942030">(81) 3194-2030</a><a href="tel:+558131942031">(81) 3194-2031</a><a href="https://www.concierge.seg.br">www.concierge.seg.br</a></article></div>
 <div className="al-roles" data-report-block="true"><Field label="SUA EMPRESA E A TI"><p>Definem políticas, prioridades, responsáveis e autorizações.</p></Field><Field label="CONCIERGE"><p>Executa a implantação, gestão e operação técnica acordadas, como apoio especializado à equipe.</p></Field></div>
 <div className="al-v7-method" data-report-block="true">Leitura baseada nas respostas fornecidas, sem inspeção ou testes do ambiente. A nota resume as escolhas do formulário; não representa percentual de proteção ou conformidade e não deve ser comparada entre as duas trilhas. As referências orientam as práticas; escopo, cobertura e dimensionamento são definidos no aprofundamento técnico. <a href={LGPD_URL}>LGPD, art. 46</a> · <a href={INCIDENT_URL}>ANPD, incidentes com dados pessoais</a>.</div>
 </Page>;
}
function OperatingContext({model:m}:{model:AssessmentReportModel}){
 const connections=m.connections?.filter(x=>['sites','capacity'].includes(x.id))||[];
 const networkFacts=m.details.find(g=>g.title==='Internet e rede')?.rows.filter(([label])=>/^(Link \d|VPN em uso|Segmentação)/.test(label)).map(([label,value])=>`${label}: ${value}`).join(' · ');
 const network=m.controls.find(c=>c.id==='firewall');const networkEditorial=diagnosticEditorial('firewall',network?.state||'unknown',network?.informed||'');
 return <Page className="al-v7-operating" model={m} kicker="05 / CONTEXTO PARA O APROFUNDAMENTO" title="Relacionar a estrutura existente à continuidade" sub={m.operatingContext||'Porte, operação e dependências informadas.'}>
 <article className="al-panel" data-report-block="true"><span className="al-label">INTERNET E REDE</span><h3>{m.equipment||'Equipamentos a esclarecer'}</h3><p>{network?.informed}</p><p className="al-v7-network-facts">{networkFacts}</p><p>{networkEditorial.meaning}</p><Source label={networkEditorial.reference} url={networkEditorial.url}/></article>
 {connections.length>0&&<div className={`al-v7-columns ${connections.length===1?'al-v7-single':''}`} data-report-block="true">{connections.slice(0,2).map(c=><article className="al-panel" key={c.id}><h3>{c.title}</h3><p>{c.basis} {c.meaning}</p><Source label={c.reference} url={c.url}/></article>)}</div>}
 {m.financial&&<article className="al-panel al-v7-finance" data-report-block="true"><span className="al-label">REFERÊNCIA ILUSTRATIVA DE PARADA</span><h3>{m.financial.range.map(n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0})).join(' a ')}</h3><p>{m.financial.assumptions}</p><p>Estimativa paramétrica do aplicativo para discutir continuidade. Não é perda observada, previsão de ataque ou economia garantida. Multas, reputação e resgate ficam fora da soma.</p></article>}
 </Page>;
}
export default function AssessmentLuminaReport({model:m,chapter,all=false}:{model:AssessmentReportModel;chapter:ReportChapter;all?:boolean}){
 const reading=reportNarrative(m);
 const selected=(reading.priorities.length?reading.priorities:prioritizedControls(m.controls,m.concern).filter(c=>c.state!=='not-applicable')).slice(0,3);
 const healthy=!reading.priorities.length;const connection=m.connections?.[0];const allUnknown=m.controls.every(c=>['unknown','not-applicable'].includes(c.state));
 const title=allUnknown?'Conhecer a proteção para decidir com clareza':healthy?'Uma estrutura favorável: o que vale preservar':reading.openingTitle;
 const summary=allUnknown?'As respostas mostram que ainda falta visibilidade sobre as proteções da empresa. A primeira contribuição da conversa é esclarecer o que existe, quem acompanha e quais informações são necessárias para decidir.':healthy?'Os controles informados já oferecem uma base para a segurança. O próximo passo é compreender como essa proteção cobre a operação e se mantém consistente quando o ambiente muda.':reading.summary;
 const show=(c:ReportChapter)=>all||chapter===c;
 return <div className={`assessment-lumina al-editorial al-v7 ${m.mode==='executive'?'al-executive-editorial':'al-full-editorial'}`} data-lumina-assessment="true">
 {show('overview')&&<Page model={m} kicker="01 / SEU CENÁRIO E A DECISÃO" title={title} sub={`${m.company} · ${reading.openingSubtitle}`}><ExecutiveDashboard model={m}/><article className="al-panel al-v7-synthesis" data-report-block="true"><span className="al-label">A LEITURA DAS SUAS RESPOSTAS</span><p>{summary}</p>{!allUnknown&&!healthy&&<p>{connection?'O aprofundamento começa pela relação entre essas condições e as atividades que sua empresa precisa manter.':reading.context.why}</p>}</article><article className="al-panel" data-report-block="true"><span className="al-label">O QUE JÁ AJUDA</span><p>{reading.favorable.length?`${reading.favorable.map(c=>c.title).join('; ')}. Esses recursos entram na conversa como parte da estrutura a aproveitar.`:'O diagnóstico organiza os pontos ainda desconhecidos para que a conversa com a equipe tenha uma direção clara.'}</p></article><div className="al-method-note" data-report-block="true">{m.facts.filter(f=>!['Controles lidos','Formato','Frentes'].includes(f.label)).map(f=>`${f.label}: ${f.value}`).join(' · ')}. Prioridades ligadas à preocupação informada: {m.concern}.</div></Page>}
 {show('findings')&&selected.map((c,i)=><Priority key={c.id} control={c} index={i} model={m}/>)}
 {!all&&chapter==='impact'&&<Page model={m} kicker="CONVERSA / IMPACTO E PRIORIDADES" title="O que estas condições significam para a operação" sub={m.impact}>{selected.map(c=><article className="al-panel" key={c.id}><h3>{diagnosticEditorial(c.id,c.state,c.informed).question}</h3><p>{diagnosticEditorial(c.id,c.state,c.informed).gain}</p></article>)}</Page>}
 {m.mode==='full'&&show('details')&&<OperatingContext model={m}/>}
 {(show('actions')||(!all&&m.mode==='executive'&&chapter==='details'))&&<Closing model={m} number={m.mode==='full'?6:5}/>}
 </div>;
}
