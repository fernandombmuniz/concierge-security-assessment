import {useState} from 'react';
import {continuityReference} from '../../supabase/functions/_shared/continuity-reference.ts';
import type {AssessmentReportModel} from '../lib/assessment-report';
const brl=(v:number)=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
export function ContinuityReference({model,print=false}:{model:AssessmentReportModel;print?:boolean}){
 const ref=continuityReference(model.contextAnswers||{});
 const [fraction,setFraction]=useState(100);
 const [cost,setCost]=useState(50);
 if(model.mode!=='full'||!ref)return null;
 const people=Math.round(ref.people*fraction/100);
 return <section className="v12-financial" data-report-block="true">
 <b>Referência ilustrativa de parada · {ref.hours}h</b>
 {print?<><strong>{brl(ref.low)} a {brl(ref.high)}</strong><p>Simulação: {ref.people} pessoas de referência × {ref.hours}h × R$ 35 a R$ 65 por pessoa/hora.</p></>:<><strong>{brl(people*ref.hours*cost)}</strong><div className="v12-sliders"><label>Parcela afetada: {fraction}%<input type="range" min={10} max={100} step={10} value={fraction} onChange={e=>setFraction(Number(e.target.value))}/></label><label>Custo por pessoa/hora: {brl(cost)}<input type="range" min={35} max={65} step={5} value={cost} onChange={e=>setCost(Number(e.target.value))}/></label></div><p>{people} pessoas simuladas × {ref.hours}h × {brl(cost)}. Ajustes não alteram o diagnóstico.</p></>}
 <p>Hipótese: um posto de trabalho por computador informado{ref.limited?' (limitada a 300)':''}, não uma contagem real de funcionários. Estimativa de produtividade indisponível, não de faturamento ou prejuízo total.</p>
 </section>;
}
