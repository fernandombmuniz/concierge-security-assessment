import { useState } from 'react';
import { downloadBriefingFromToken } from '../lib/briefing-download';
export default function InternalBriefingButton({token}:{token:string|null|undefined}){
 const[busy,setBusy]=useState(false);const[error,setError]=useState('');if(!token)return null;
 return <div data-pdf-ignore="true"><button type="button" disabled={busy} onClick={()=>{setBusy(true);setError('');void downloadBriefingFromToken(token).catch(e=>setError(e instanceof Error?e.message:'Não foi possível baixar o briefing.')).finally(()=>setBusy(false));}} className="rounded-xl border border-teal-500/40 bg-teal-500/15 px-4 py-3 font-semibold text-teal-100 disabled:opacity-50">{busy?'Gerando briefing…':'Baixar briefing interno em PDF'}</button>{error&&<p role="alert" className="mt-2 max-w-xl text-sm text-amber-200">{error}</p>}</div>;
}
