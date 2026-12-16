import type { jsPDF } from 'jspdf';

let fontFiles:Promise<string[]>|undefined;
async function loadFonts(){
  if(!fontFiles)fontFiles=Promise.all(['/fonts/plus-jakarta-0.ttf','/fonts/plus-jakarta-3.ttf'].map(async url=>{
    const response=await fetch(url,{cache:'force-cache'});if(!response.ok)throw Error('Não foi possível carregar a fonte da camada de texto do PDF.');
    const bytes=new Uint8Array(await response.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);
  })).catch(error=>{fontFiles=undefined;throw error;});return fontFiles;
}
export async function preparePdfTextLayer(pdf:jsPDF){
 const files=await loadFonts();pdf.addFileToVFS('assessment-regular.ttf',files[0]!);pdf.addFont('assessment-regular.ttf','AssessmentText','normal');pdf.addFileToVFS('assessment-bold.ttf',files[1]!);pdf.addFont('assessment-bold.ttf','AssessmentText','bold');
}
/** Mantém a imagem visual e posiciona texto Unicode selecionável sobre cada palavra. */
export function addPdfTextLayer(pdf:jsPDF,page:HTMLElement,width:number,height:number){
 const bounds=page.getBoundingClientRect();const sx=pdf.internal.pageSize.getWidth()/width,sy=pdf.internal.pageSize.getHeight()/height;
 const walker=document.createTreeWalker(page,NodeFilter.SHOW_TEXT);const range=document.createRange();
 pdf.saveGraphicsState();
 try{for(let node=walker.nextNode();node;node=walker.nextNode()){
   const parent=node.parentElement;if(!parent||parent.closest('svg,script,style'))continue;
   const style=getComputedStyle(parent);if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)continue;
   const raw=node.textContent||'';if(!raw.trim())continue;
   const size=Number.parseFloat(style.fontSize);if(!Number.isFinite(size)||size<=0)continue;
   pdf.setFont('AssessmentText',Number.parseInt(style.fontWeight,10)>=600?'bold':'normal');pdf.setFontSize(size*sx*72/25.4);
   for(const match of raw.matchAll(/\S+/gu)){
     const offset=match.index!;range.setStart(node,offset);range.setEnd(node,offset+match[0].length);
     const box=range.getBoundingClientRect();if(!box.width||!box.height||box.bottom<=bounds.top||box.top>=bounds.top+height)continue;
     const word=style.textTransform==='uppercase'?match[0].toLocaleUpperCase('pt-BR'):match[0];
     const nativeWidth=pdf.getTextWidth(word);const scale=nativeWidth>0?box.width*sx/nativeWidth:1;
     pdf.text(word,(box.left-bounds.left)*sx,(box.bottom-bounds.top)*sy,{baseline:'bottom',renderingMode:'invisible',horizontalScale:Math.max(.3,Math.min(3,scale))});
   }
 }}finally{range.detach();pdf.restoreGraphicsState();}
}
