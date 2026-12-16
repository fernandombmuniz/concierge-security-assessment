import { useState, useLayoutEffect, useEffect, useRef, type ReactNode } from "react";
import { Moon, Sun, ArrowRight } from "lucide-react";
import "./stage.css";
import { flushSync } from "react-dom";

const ease="cubic-bezier(.19,.82,.21,1)";
const reduce=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
export function moveStep(back:boolean,update:()=>void){
  const panel=document.querySelector<HTMLElement>(".cs-form");
  if(!panel||reduce()){update();return}
  const box=panel.getBoundingClientRect();
  const ghost=panel.cloneNode(true) as HTMLElement;
  ghost.inert=true;
  ghost.setAttribute("aria-hidden","true");
  ghost.querySelectorAll("[id]").forEach(el=>el.removeAttribute("id"));
  ghost.classList.add("v-ghost");
  Object.assign(ghost.style,{position:"fixed",pointerEvents:"none",margin:"0",left:box.x+"px",top:box.y+"px",width:box.width+"px"});
  ghost.querySelectorAll("section>div:last-child.flex,.mt-7.flex,.v-signal,section>small").forEach(el=>{(el as HTMLElement).style.visibility="hidden"});
  const host=panel.parentElement;
  flushSync(update);
  if(panel.isConnected||!host?.isConnected){
    const part=panel.querySelector('.v-part');
    if(part){part.animate([{opacity:0,transform:"translateX("+(back?-60:60)+"vw)"},{opacity:1,transform:"none"}],{duration:430,easing:ease});panel.focus({preventScroll:true})}
    return;
  }
  host.append(ghost);
  const out=ghost.animate([{opacity:1,transform:"translateX(0)"},{opacity:0,transform:"translateX("+(back?52:-52)+"vw) scale(.94)"}],{duration:270,easing:"cubic-bezier(.42,0,.58,1)",fill:"forwards"});
  out.finished.then(()=>ghost.remove(),()=>ghost.remove());
}

function Signal({step}:{step:number}){
 const svg=useRef<SVGSVGElement>(null);
 const [geometry,setGeometry]=useState<{w:number;h:number;x:number;y:number;points:{x:number;y:number;active:boolean}[]}|null>(null);
 useLayoutEffect(()=>{
  const layer=svg.current,host=layer?.parentElement;
  if(!layer||!host)return;
  let frame=0,until=performance.now()+850;
  const measure=()=>{
   const rect=host.getBoundingClientRect();
   const buttons=Array.from(host.querySelectorAll<HTMLButtonElement>('.scene-question button[aria-pressed]')).filter(el=>el.getBoundingClientRect().width>0);
   if(!buttons.length||window.innerWidth<950){setGeometry(null);return;}
   const points=buttons.map(el=>{const r=el.getBoundingClientRect();return {x:r.left-rect.left,y:r.top+r.height/2-rect.top,active:el.getAttribute('aria-pressed')==='true'};});
   const x=Math.min(...points.map(p=>p.x))-Math.min(108,rect.width*.09);
   const y=points.reduce((sum,p)=>sum+p.y,0)/points.length;
   const next={w:rect.width,h:rect.height,x,y,points};
   setGeometry(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
  };
  const run=()=>{measure();if(performance.now()<until)frame=requestAnimationFrame(run);};
  const refresh=()=>{cancelAnimationFrame(frame);until=performance.now()+500;frame=requestAnimationFrame(run);};
  const resize=new ResizeObserver(refresh);resize.observe(host);
  const mutation=new MutationObserver(refresh);mutation.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed']});
  window.addEventListener('resize',refresh);run();
  return()=>{cancelAnimationFrame(frame);resize.disconnect();mutation.disconnect();window.removeEventListener('resize',refresh);};
 },[step]);
 return <svg ref={svg} className="v-signal v12-signal" aria-hidden="true" viewBox={geometry?'0 0 '+geometry.w+' '+geometry.h:undefined}>
 {geometry&&<><circle cx={geometry.x} cy={geometry.y} r="45" fill="none" stroke="currentColor" opacity=".15"/><circle cx={geometry.x} cy={geometry.y} r="24" fill="none" stroke="currentColor" opacity=".3"/>
 {geometry.points.map((p,i)=><g key={i} className={p.active?'v12-active':''}><path pathLength="1" d={'M '+geometry.x+' '+geometry.y+' C '+(geometry.x+38)+' '+geometry.y+', '+(p.x-32)+' '+p.y+', '+p.x+' '+p.y} stroke="currentColor" strokeWidth={p.active?2.5:1} opacity={p.active?1:.42} fill="none"/><circle cx={p.x} cy={p.y} r={p.active?4:2.4} fill="currentColor"/></g>)}
 <circle cx={geometry.x} cy={geometry.y} r="6" fill="currentColor"/></>}
 </svg>;
}
export function Stage({
  children,
  position,
  total,
  back = false,
  label,
}: {
  children: ReactNode;
  position?: number;
  total?: number;
  back?: boolean;
  label: string;
}) {
  const [dark, set] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      set(localStorage.getItem("assessment-theme") === "dark");
    } catch {}
  }, []);
  useEffect(() => {
    if (position) content.current?.focus({ preventScroll: true });
  }, [position]);
  useLayoutEffect(()=>{
    const node=content.current;
    if(!node||reduce())return;
    const sign=back?-1:1;
    function glide(el:Element,d:number,delay:number,duration:number){
      el.animate([{opacity:0,transform:"translate3d("+sign*d+"vw,0,0)"},{opacity:1,transform:"translate3d(0,0,0)"}],{duration,delay,easing:ease,fill:"backwards"});
    }
    if(position){
      const lead=node.querySelectorAll("legend,h1,.scene-question>p,.space-y-5>div:not(.scene-question)");
      if(!node.querySelector("section .space-y-5")) glide(node,46,135,525);
      else lead.forEach((el,i)=>glide(el,42,145+i*45,530));
      node.querySelectorAll(".scene-question button").forEach((el,i)=>glide(el,32,145+i*33,465));
    }
    node.querySelectorAll(".cs-hero>div").forEach((el,i)=>glide(el,25,90*i,640));
  },[position,back,label]);
  useEffect(()=>{
    const root=surface.current;

    if(!root)return;
    const nav=root.querySelector(".result-index");
    const reveal=()=>{
      const current=nav?.querySelector<HTMLElement>("[aria-current]");
      if(nav&&current)nav.scrollLeft+=current.getBoundingClientRect().left-nav.getBoundingClientRect().left-12;
    };
    const observer=new MutationObserver(reveal);
    if(nav){observer.observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});reveal()}
    const navigate=(delta:number)=>{
      const chapters=Array.from(root.querySelectorAll<HTMLButtonElement>(".result-index button"));
      const index=chapters.findIndex(button=>button.hasAttribute("aria-current"));
      const button=index>=0?chapters[index+delta]:root.querySelector<HTMLButtonElement>(delta>0?"[data-forward]":"[data-back]");
      if(!button||button.disabled)return;
      root.style.setProperty("--scene-direction",delta>0?"36px":"-36px");
      button.click();
      if(index>=0)button.focus({preventScroll:true});
    };
    const key=(event:KeyboardEvent)=>{
      if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.repeat||event.defaultPrevented)return;
      if(event.target instanceof Element&&event.target.closest("input,textarea,select,[contenteditable=true],[role=dialog]"))return;
      if(event.key==="ArrowRight"||event.key==="ArrowLeft"){
        event.preventDefault();navigate(event.key==="ArrowRight"?1:-1);
      }
    };
    let start:Touch|null=null;
    const begin=(e:TouchEvent)=>{start=e.touches.length===1&&!(e.target as Element).closest("input,textarea,select,nav,[role=dialog]")?e.touches[0]!:null};
    const finish=(e:TouchEvent)=>{
      const end=e.changedTouches[0];if(!start||!end)return;
      const dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
      start=null;
      if(Math.abs(dx)>65&&Math.abs(dx)>2*Math.abs(dy))navigate(dx<0?1:-1);
    };
    let last=0,amount=0,locked=false;
    const wheel=(e:WheelEvent)=>{
      if(e.ctrlKey||e.metaKey||e.defaultPrevented||innerWidth<950||document.querySelector('[role="dialog"]')||(e.target as Element).closest('input,textarea,select,details'))return;
      const dx=Math.abs(e.deltaX)>Math.abs(e.deltaY);
      if(!dx&&document.documentElement.scrollHeight>innerHeight+4)return;
      const now=performance.now();
      if(now-last>180){locked=false;amount=0}
      last=now;
      if(locked)return;
      amount+=(dx?e.deltaX:e.deltaY)*(e.deltaMode?24:1);
      if(Math.abs(amount)<40)return;
      locked=true;
      if(amount<0&&root.querySelector('[data-scene="01"]'))return;
      navigate(Math.sign(amount));
    };
    root.addEventListener("wheel",wheel,{passive:true});
    window.addEventListener("keydown",key);
    root.addEventListener("touchstart",begin,{passive:true});
    root.addEventListener("touchend",finish,{passive:true});
    return ()=>{observer.disconnect();root.removeEventListener("wheel",wheel);window.removeEventListener("keydown",key);root.removeEventListener("touchstart",begin);root.removeEventListener("touchend",finish)};
  },[label]);
  return (
    <div ref={surface} className="cs" data-theme={dark ? "dark" : "light"}>
      <div aria-hidden="true" className="v-atmos" style={{transform:'translateX('+((position||0)%5*7-14)+'vw)'}}/>
      <header className="cs-head" data-pdf-ignore="true">
        <img src="/favicon.png" alt="" />
        <div>
          <strong>Concierge</strong>
          <small>{label}</small>
        </div>
        <button
          type="button"
          aria-label="Modo escuro"
          aria-pressed={dark}
          onClick={() => {
            set(!dark);
            try {
              localStorage.setItem("assessment-theme", dark ? "light" : "dark");
            } catch {}
          }}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      {position && total ? (
        <div className="cs-meter">
          <div
            className="cs-track"
            role="progressbar"
            aria-label="Progresso"
            aria-valuenow={position}
            aria-valuemin={0}
            aria-valuemax={total}
          >
            <div style={{ transform: "scaleX(" + position / total + ")" }} />
            <i style={{ transform: "translateX(" + (100 * position) / total + "%)" }} />
          </div>
          <small>
            {String(position).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </small>
        </div>
      ) : null}
      <div
        key={position}
        ref={content} data-scene={position?String(position).padStart(2,"0"):undefined}
        tabIndex={-1}
        className={position ? "cs-form cs-in" : ""}
        style={{ "--move": back ? "-42px" : "42px" } as React.CSSProperties}
      >
        {position&&label==="Diagnóstico executivo"?<Signal step={position}/>:null}
        {children}
      </div>
    </div>
  );
}
export function Intro({
  children,
  mode,
  choose,
}: {
  children?: ReactNode;
  mode?: string | undefined;
  choose: () => void;
}) {
  return (
    <Stage label="Segurança digital">
      <div key={mode || "home"} className="cs-hero">
        <div>
          <small>Diagnóstico de segurança</small>
          <h1>
            {mode ? (
              <>
                Antes de
                <br />
                <em>começar.</em>
              </>
            ) : (
              <>
                Como está a<br />
                <em>sua proteção?</em>
              </>
            )}
          </h1>
          <p>
            {mode
              ? mode + " · Responda com o que você sabe hoje."
              : "Descubra o que já ajuda sua empresa e onde vale agir primeiro. Ao final, receba seu relatório em PDF."}
          </p>
        </div>
        <div className="cs-path">
          {!mode && (
            <svg
              className="cs-links"
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <path d="M1 50 H28 C56 50 51 0 100 0" />
              <path d="M1 50 H28 C56 50 51 100 100 100" />
            </svg>
          )}
          {mode ? (
            <>
              <button onClick={choose}>← Escolher outro diagnóstico</button>
              {children}
            </>
          ) : (
            <>
              <a href={"/executive" + (typeof location === "undefined" ? "" : location.search)}>
                <b>2 min</b>
                <span>
                  <strong>Executivo</strong>Impacto de uma parada, acessos e recuperação.
                </span>
                <ArrowRight />
              </a>
              <button onClick={choose}>
                <b>5 min</b>
                <span>
                  <strong>Completo</strong>Rede, computadores, backup e resposta da TI.
                </span>
                <ArrowRight />
              </button>
            </>
          )}
        </div>
      </div>
    </Stage>
  );
}
