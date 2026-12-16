import { Download, Loader2, ArrowUpRight } from 'lucide-react';
import { reportNarrative, type AssessmentReportModel } from '../lib/assessment-report';
export function AssessmentCompletion({model,onDownload,busy,disabled}:{model:AssessmentReportModel;onDownload:()=>void;busy:boolean;disabled:boolean}){
 const attention=model.controls.filter(c=>c.state==='attention').length;
 const unknown=model.controls.filter(c=>c.state==='unknown').length;
 const priorities=reportNarrative(model).priorities.length;
 const dims=new Set(model.controls.map(c=>c.area)).size;
 return <section className="v15-completion" aria-labelledby="completion-title">
  <div className="v15-complete-mark"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" opacity=".24"/><circle cx="50" cy="50" r="37" fill="var(--wash)" stroke="currentColor" strokeWidth="1.5"/><path pathLength="1" d="M32 50 L45 63 L70 37" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="v15-check-path"/></svg></div>
  <div className="v15-completion-title"><h1 id="completion-title">Você concluiu seu diagnóstico de cibersegurança.</h1><p>{model.company} · {attention?'Você já conhece os pontos que merecem atenção e o que discutir com sua equipe.':unknown?'As informações em aberto estão organizadas para orientar a validação.':'As práticas informadas estão registradas para validação e acompanhamento.'}</p></div>
  <div className="v15-stats">{[[attention,'Controles em atenção'],[priorities,'Prioridades identificadas'],[dims,'Dimensões avaliadas']].map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
  {unknown>0&&<p className="v15-subnote">{unknown} {unknown===1?'controle ainda precisa':'controles ainda precisam'} de confirmação técnica.</p>}
  <div className="v15-final-delivery"><h2>Seu relatório está pronto.</h2><p>Resultados e recomendações personalizados para compartilhar com sua equipe.</p><button className="v15-primary v15-final-download" type="button" onClick={onDownload} disabled={busy||disabled}>{busy?<Loader2 size={23} className="animate-spin"/>:<Download size={23}/>} {busy?'Gerando PDF…':'Baixar meu relatório completo'}</button><a href="https://wa.me/5581981486452" target="_blank" rel="noreferrer" className="v15-text-button">Conversar com um especialista <ArrowUpRight size={17}/></a></div>
 </section>;
}
