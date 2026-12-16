import type {ReactNode} from 'react';
import {reportNarrative,type AssessmentReportModel as Model,type ReportControl} from '../lib/assessment-report';
import {controlDecision,controlOutcome} from '../lib/control-reading';
import {decision,insight} from '../lib/decision-reading';
import {diagnosticEditorial} from '../../supabase/functions/_shared/diagnostic-editorial.ts';
import {Orbit} from './Orbit';
import './decision-pages.css';
const state={confirmed:'Informado',attention:'Em atenção',unknown:'A confirmar','not-applicable':'Não se aplica'};
const nist='https://doi.org/10.6028/NIST.CSWP.29';
const wa='https://wa.me/5581981486452';
function Page({m,label,title,children}:{m:Model;label:string;title:string;children:ReactNode}){
 return <section data-pdf-page="true" className="al-page sheet11">
 <header className="al-top"><strong>CONCIERGE SEGURANÇA DIGITAL</strong><span>{m.mode==='full'?'DIAGNÓSTICO COMPLETO':'DIAGNÓSTICO EXECUTIVO'} · {m.company}</span></header>
 <div className="al-heading"><b>{label}</b><h2>{title}</h2></div>
 <div className="al-body">{children}</div><footer className="al-footer"><span>{m.company}</span><span>Concierge Segurança Digital · Respostas declaradas pela empresa</span></footer>
 </section>
}
function Matrix({m,rows,label}:{m:Model;rows:ReportControl[];label:string}){
 return <Page m={m} label="BASE TÉCNICA · NIST CSF 2.0 E CIS CONTROLS v8" title={label}>
 <div className="v11-context">{m.facts.filter(f=>!['Controles lidos','Formato','Frentes','Telefone'].includes(f.label)).map(f=>f.label+' · '+f.value).join('  •  ')}</div>
 <div className="v11-table"><div><b>Controle</b><b>Situação</b><b>Resposta registrada</b><b>O que permite confirmar</b><b>Referência</b></div>
 {rows.map(c=>{const t=insight(c);return <div key={c.id}><strong>{t.title}</strong><span className={'s-'+c.state}>{state[c.state]}</span><span>{t.answer}</span><span>{c.state==='not-applicable'?'Fora do uso declarado':c.evidence}</span><span><a href={nist}>{t.ref}</a>{c.id!=='owner'&&<><br/><a href={c.url}>{c.reference.replace(" · Controle "," · ")}</a></>}</span></div>})}</div>
 <div className="v11-note">“Em atenção” indica limitação declarada; “Informado”, prática descrita; “A confirmar”, informação insuficiente ou não coletada. Referências clicáveis: práticas do NIST CSF 2.0, CIS v8 e NIST AI 600-1. Não certificam conformidade.</div>
 </Page>
}
export function DecisionPages({m}:{m:Model}){
 const full=m.mode==='full',r=reportNarrative(m),ps=r.priorities,d=decision(m,ps);
 const good=r.favorable.map(c=>insight(c).title+' · '+insight(c).answer);
 const detail=(i:number,key:string)=>m.details[i]?.rows.find(x=>x[0]===key)?.[1]||'Não informado';
 const agenda=ps.length?ps:r.favorable.slice(0,3);
 const rows=[...m.controls].sort((a,b)=>a.area.localeCompare(b.area,'pt-BR'));
 const network=diagnosticEditorial('firewall',m.controls.find(x=>x.id==='firewall')?.state||'unknown',[m.equipment?.replace('como MikroTik',''),detail(1,'Solução')].join(' '));
 return <div className="assessment-lumina d11" data-lumina-assessment="true">
 <Page m={m} label={'DECISÃO  /  '+m.concern} title={d.title}>
 <div className="v11-cover-context">{m.facts.filter(f=>["Computadores","Internet principal","Internet"].includes(f.label)&&f.value!=="Não informado"&&f.value!=="Não informada").map(f=>f.label+": "+f.value).join(" • ")}</div><div className="v11-grid"><div><Orbit model={m} print/><p className="v11-note">A nota resume as respostas e considera proteções parciais. Não representa percentual de proteção ou de conformidade.</p></div>
 <div><b>{ps.length?'POR ONDE COMEÇAR':'PRÁTICAS INFORMADAS'}</b><p>{d.reason}</p>
 {agenda.map((c,i)=><div className="v11-line" key={c.id}><strong>{String(i+1).padStart(2,'0')} · {insight(c).title}</strong><span>{insight(c).answer}</span><p>{c.state==='confirmed'||c.state==='unknown'||insight(c).impact===d.reason?(d.title===insight(c).question?c.action:insight(c).question):insight(c).impact}</p></div>)}</div></div>
 <div className="v11-band"><section><b>{good.length?'O QUE JÁ AJUDA':'INFORMAÇÕES A CONFIRMAR'}</b><p>{good.length?good.join('  /  '):'As respostas ainda precisam ser validadas com a equipe de TI.'}</p></section><section><b>PRÓXIMA CONVERSA</b><p>Em 30 minutos, vamos definir com sua equipe o que verificar primeiro. <a href={wa}>Conversar com a Concierge</a></p></section></div>
 </Page>
 <Page m={m} label="PRIORIDADES  /  RESPONSABILIDADES" title={ps.length?'O que muda na rotina da empresa?':'Como preservar a cobertura informada?'}>
 {agenda.map((c,i)=>{const x=insight(c),e=diagnosticEditorial(c.id,c.state,c.informed);return <div className="v11-priority" key={c.id}>
 <div><b>0{i+1} · {state[c.state]}</b><small className="v12-class">{c.state==="unknown"?"Validação técnica":c.state==="confirmed"?"Preservar e verificar":["backup","restore","isolation","mfa","firewall","threat","endpoint","protection","inventory","vulnerability","owner","shared","offboarding"].includes(c.id)?"Fundamento a validar":"Evolução operacional"}</small><h3>{x.title}</h3><p>{x.answer}</p></div>
 <div><b>{c.state==='unknown'?'O QUE FALTA SABER':'DECISÃO DA EMPRESA'}</b><p>{c.state==='unknown'?x.question:controlDecision(c)}</p><strong>{c.state==='unknown'?c.evidence:controlOutcome(c)}</strong></div>
 <div><b>COMO A CONCIERGE CONTRIBUI</b><p>{e.help}</p></div></div>})}
 </Page>
 {full&&<Page m={m} label="OPERAÇÃO  /  DEPENDÊNCIAS" title="O que precisa funcionar em conjunto?">
 <div className="v11-context">{m.operatingContext}</div>
 <div className="v11-pair"><section><b>CONECTIVIDADE E PROTEÇÃO</b><h3>{m.equipment?.replace(', como MikroTik','')||'Equipamento a confirmar'}</h3><p>{m.facts.find(f=>f.label==='Internet')?.value} · {detail(1,'Solução')}</p><p>{m.connections?.find(x=>x.id==="edge")?.meaning||network.meaning}</p></section>
 <section><b>EQUIPAMENTOS E RESPOSTA</b><h3>{detail(2,'Solução')!=='Solução não informada'?detail(2,'Solução'):detail(2,'Proteção')}</h3><p>Servidores · {detail(2,'Servidores')} / Alertas · {detail(2,'Resposta aos alertas')}</p><p>{m.connections?.find(x=>x.id==='capacity')?.meaning||'Compare os equipamentos em uso com os que aparecem na ferramenta de proteção. Uma máquina ausente da gestão pode ficar sem acompanhamento.'}</p></section>
 <section><b>CONTINUIDADE</b><h3>Parada tolerada · {detail(3,'Parada tolerada')}</h3><p>Local dos dados · {detail(3,'Local dos dados')} / Restauração · {detail(3,'Restauração')}</p><p>{m.connections?.find(x=>x.id==='recovery')?.meaning||'O tempo de retorno inclui recuperar os arquivos, abrir os sistemas e confirmar que a equipe consegue trabalhar.'}</p></section>
 <section><b>ACESSOS E RESPONSABILIDADES</b><h3>Acesso de fora da rede · {detail(1,'Acesso de fora da rede')}</h3><p>Segmentação · {detail(1,'Segmentação da rede')} / Fora do expediente · {detail(4,'Fora do expediente')}</p><p>{m.connections?.find(x=>['remote','sites','response'].includes(x.id))?.meaning||'Quais acessos externos alcançam sistemas críticos e quem pode suspendê-los em uma ocorrência?'}</p></section></div>
 </Page>}
 <Page m={m} label="CONCIERGE EXPERIENCE  /  30 MINUTOS" title="Que decisão podemos tomar juntos?">
 <div className="v11-grid"><div><b>PAUTA DA CONVERSA</b><div className="v11-line"><strong>01 · Confirmar o cenário</strong><p>{agenda.length?'Aprofundar: '+agenda.map(c=>insight(c).title.toLocaleLowerCase('pt-BR')).join(', ')+'.':'Confirmar a estrutura e as informações em aberto.'}</p></div><div className="v11-line"><strong>02 · Visualizar a proteção</strong><p>Demonstrar como as alternativas se conectam à estrutura declarada no Concierge Experience.</p></div><div className="v11-line"><strong>03 · Combinar a sequência</strong><p>Alinhar as validações e responsabilidades para os próximos passos.</p></div></div>
 <div><b>O QUE VOCÊ LEVA DA REUNIÃO</b><h3>Uma ordem de ação para a sua empresa</h3><p>Vamos começar por este ponto e identificar o serviço que mais depende dessa proteção, o que já existe e qual decisão precisa de um responsável.</p><p>Sua equipe define as prioridades e autoriza mudanças. A Concierge avalia as alternativas e explica quais atividades técnicas pode assumir no escopo acordado.</p><a className="v11-cta" href={wa}>Agendar uma conversa pelo WhatsApp</a><p>Não é preciso preparar documentos.</p></div></div>
 <div className="v11-band"><section><b>COMO LER</b><p>Leitura das respostas de {m.contact}, sem inspeção ou teste do ambiente. As prioridades consideram a preocupação, condições declaradas e dependências entre controles. As duas trilhas usam escalas próprias.</p></section><section><b>CANAIS OFICIAIS</b><p><a href="mailto:concierge@concierge.seg.br">concierge@concierge.seg.br</a> · <a href="https://www.concierge.seg.br">concierge.seg.br</a></p></section></div>
 </Page>
 <Matrix m={m} rows={full?rows.slice(0,9):rows} label={full?'Controles e evidências · 1 de 2':'As respostas que sustentam a análise'}/>
 {full&&<Matrix m={m} rows={rows.slice(9)} label="Controles e evidências · 2 de 2"/>}
 </div>
}
