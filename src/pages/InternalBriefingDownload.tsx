import { fetchInternalBriefing } from '../lib/briefing-download';
import { useEffect, useState } from 'react';
import { downloadInternalBriefingPdf } from '../lib/internal-briefing-pdf';

type Briefing={html:string;subject:string;companyName:string};
export default function InternalBriefingDownload(){
  const [briefing,setBriefing]=useState<Briefing|null>(null);
  const [message,setMessage]=useState('Validando o link protegido…');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const token=new URLSearchParams(window.location.search).get('briefingInterno');
    const base=import.meta.env['VITE_SUPABASE_URL'] as string|undefined;
    const key=import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] as string|undefined;
    if(!token||!base||!key){setMessage('Não foi possível abrir o briefing. Verifique o link e a configuração do aplicativo.');return;}
    void (async()=>{try{
      const b=await fetchInternalBriefing(token,controller.signal);
      if(controller.signal.aborted)return;
      setBriefing({...b,companyName:b.companyName || 'Diagnóstico'});setMessage('O briefing está pronto. O download será iniciado. Se necessário, use o botão abaixo.');
      await downloadInternalBriefingPdf(b.html,b.companyName||'Diagnóstico');
    }catch(e){if(!controller.signal.aborted)setMessage(e instanceof Error?e.message:'Não foi possível baixar o briefing.');}})();
    return()=>controller.abort();
  },[]);
  return <main style={{maxWidth:720,margin:'60px auto',padding:24,color:'#e2e8f0'}}><h1>Briefing interno da Concierge</h1><p role="status">{message}</p>{briefing&&<><h2>{briefing.companyName}</h2><p>Documento interno com análise, perguntas para a reunião e respostas registradas. Não substitui o relatório do cliente.</p><button disabled={busy} onClick={()=>{setBusy(true);void downloadInternalBriefingPdf(briefing.html,briefing.companyName).catch(()=>setMessage('Não foi possível gerar o PDF. Tente novamente.')).finally(()=>setBusy(false));}} style={{padding:'12px 20px',background:'#14b8a6',color:'#07192b',borderRadius:8,fontWeight:700}}>{busy?'Gerando…':'Baixar briefing interno em PDF'}</button></>}<p style={{marginTop:24,fontSize:13}}>Uso interno. Preserve o acesso ao documento e ao link recebido por e-mail.</p></main>;
}
