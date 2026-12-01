import { useEffect, useState } from 'react';
export interface ReportContact {name:string;email:string;}
export function useReportContact(assessmentId?:string|null,publicToken?:string|null,token?:string|null){
  const [state,setState]=useState<{contact:ReportContact|null;loading:boolean}>({contact:null,loading:false});
  useEffect(()=>{setState({contact:null,loading:false});if(!token&&(!assessmentId||!publicToken))return;
    const base=import.meta.env['VITE_SUPABASE_URL'] as string|undefined;const key=import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] as string|undefined;if(!base||!key)return;
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),5000);let live=true;setState({contact:null,loading:true});
    void fetch(`${base.replace(/\/$/,'')}/functions/v1/assessment-api`,{method:'POST',headers:{'Content-Type':'application/json',apikey:key},body:JSON.stringify({action:'report_contact',...(token?{token}:{assessmentId,publicToken})}),signal:controller.signal,cache:'no-store'}).then(async r=>{if(!r.ok)return null;const b=await r.json() as {contact?:ReportContact};const c=b.contact;return c&&typeof c.name==='string'&&typeof c.email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)?c:null;}).then(contact=>{if(live)setState({contact,loading:false});}).catch(()=>{if(live)setState({contact:null,loading:false});}).finally(()=>clearTimeout(timer));
    return()=>{live=false;clearTimeout(timer);controller.abort();};
  },[assessmentId,publicToken,token]);return state;
}
