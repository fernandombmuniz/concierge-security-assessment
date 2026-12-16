import { downloadInternalBriefingPdf } from './internal-briefing-pdf';
export interface ProtectedBriefing {html:string;subject:string;companyName:string;handoff?:unknown;}
export async function fetchInternalBriefing(token:string,signal?:AbortSignal):Promise<ProtectedBriefing>{
 const base=import.meta.env['VITE_SUPABASE_URL'] as string|undefined;const key=import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] as string|undefined;
 if(!token||!base||!key)throw Error('Não foi possível abrir o briefing. Verifique o link e a configuração do aplicativo.');
 const response=await fetch(`${base.replace(/\/$/,'')}/functions/v1/assessment-api`,{method:'POST',headers:{'Content-Type':'application/json',apikey:key},body:JSON.stringify({action:'internal_briefing',token}),...(signal?{signal}:{}),cache:'no-store'});
 const body=await response.json() as ProtectedBriefing & {success?:boolean};
 if(!response.ok||!body.success||typeof body.html!=='string')throw Error('O briefing está indisponível ou o link expirou. Se o relatório do cliente abre normalmente, confira se a função assessment-api foi atualizada no mesmo projeto do aplicativo.');
 return {...body,companyName:body.companyName||'Diagnóstico'};
}
export async function downloadBriefingFromToken(token:string){const b=await fetchInternalBriefing(token);await downloadInternalBriefingPdf(b.html,b.companyName);}
