import { jsPDF } from 'jspdf';
import { sanitizePdfFileName } from './report-pdf';

/** PDF textual, pesquisável, com todo o conteúdo do mesmo HTML do e-mail. */
export async function downloadInternalBriefingPdf(html:string, company:string) {
  const doc=new DOMParser().parseFromString(html,'text/html');
  doc.querySelectorAll('script,style,noscript').forEach(x=>x.remove());
  // O PDF é compartilhável internamente e não deve transportar tokens de acesso.
  doc.querySelectorAll('a[href]').forEach(a=>{
    const href=a.getAttribute('href')||'';
    if(/[?&](?:internalReport|briefingInterno)=/i.test(href)){a.removeAttribute('href');a.textContent='Acesso protegido disponível no e-mail original.';}
  });
  const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
  pdf.setProperties({title:`Briefing interno - ${company}`,author:'Concierge Segurança Digital | QOS Tecnologia',subject:'Uso interno. Respostas declaradas e hipóteses para validação.'});
  const left=15,width=180,bottom=277;let y=24;
  const clean=(s:string)=>s.replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[–—]/g,'-').replace(/→/g,'>').replace(/\u00a0/g,' ');
  const header=()=>{pdf.setFont('helvetica','bold');pdf.setFillColor(9,43,72);pdf.rect(0,0,210,7,'F');pdf.setFontSize(9);pdf.setTextColor(15,118,110);pdf.text('CONCIERGE | BRIEFING DE INTELIGÊNCIA CONSULTIVA',left,12);pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(71,85,105);pdf.text(pdf.splitTextToSize(clean(company),135)[0] || 'Diagnóstico',left,17);pdf.setDrawColor(203,213,225);pdf.line(left,20,195,20);};
  const next=()=>{pdf.addPage();y=26;header();};header();
  const text=(value:string,size=10,bold=false,url:string|null=null)=>{
    if(!value.trim())return;
    pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(15,23,42);
    const lines=pdf.splitTextToSize(clean(value),width) as string[];const lineHeight=size*0.42;
    if(y+Math.min(lines.length,3)*lineHeight+(bold?7:0)>bottom)next();
    for(const line of lines){if(y+lineHeight>bottom)next();pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(...(bold?[9,43,72]:[15,23,42]) as [number,number,number]);pdf.text(line,left,y);if(url && /^(https?:\/\/|mailto:|tel:)/i.test(url))pdf.link(left,y-lineHeight+1,Math.min(width,pdf.getTextWidth(line)),lineHeight,{url});y+=lineHeight;}
    y+=bold?2.5:1.8;
  };
  const row=(cells:HTMLElement[])=>{
    const values=cells.map(x=>(x.innerText || x.textContent || '').trim());
    const label=values.shift()||'';const value=values.join('\n');
    pdf.setFont('helvetica','bold');pdf.setFontSize(9);const labels=pdf.splitTextToSize(clean(label),59) as string[];
    pdf.setFont('helvetica','normal');const valuesLines=pdf.splitTextToSize(clean(value),113) as string[];
    const count=Math.max(labels.length,valuesLines.length);const lineHeight=4.0;
    if(y+Math.min(count,8)*lineHeight+5>bottom)next();
    for(let i=0;i<count;i++){
      if(y+lineHeight>bottom){next();text(`${label} (continuação)`,9,true);}
      pdf.setFont('helvetica','bold');pdf.setTextColor(71,85,105);pdf.setFontSize(9);if(labels[i])pdf.text(labels[i]!,left,y);
      pdf.setFont('helvetica','normal');pdf.setTextColor(15,23,42);if(valuesLines[i])pdf.text(valuesLines[i]!,left+65,y);y+=lineHeight;
    }
    y+=2.5;pdf.setDrawColor(226,232,240);pdf.line(left,y-1,195,y-1);y+=1.5;
  };
  // Presentation tables are traversed; only terminal rows are rendered as data.
  function visit(node:Element) {
    const tag=node.tagName.toLowerCase();
    if(['h1','h2','h3','p','strong','b','li'].includes(tag)) {text(node.textContent||'',tag==='h1'?17:tag==='h2'?13:tag==='h3'?11:10,tag!=='p',tag==='p'?node.querySelector('a')?.getAttribute('href')||null:null);return;}
    if(tag==='tr'&&!node.querySelector('table,h1,h2,h3,p,div')&&node.children.length>1) {row(Array.from(node.children) as HTMLElement[]);return;}
    if(tag==='a') {text(node.textContent||'',10,true,node.getAttribute('href'));return;}
    for(const child of Array.from(node.childNodes)){if(child.nodeType===1)visit(child as Element);else if(child.nodeType===3&&child.textContent?.trim())text(child.textContent,9);}
  }
  visit(doc.body);
  const total=pdf.getNumberOfPages();const stamp=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Fortaleza'}).format(new Date());
  for(let i=1;i<=total;i++){pdf.setPage(i);pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(100,116,139);pdf.text(`Confidencial | Uso interno | Gerado em ${stamp} | ${i}/${total}`,left,289);}
  pdf.save(`concierge-briefing-interno-${sanitizePdfFileName(company)}.pdf`);
}
