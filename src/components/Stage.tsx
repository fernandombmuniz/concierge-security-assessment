import { useState, useLayoutEffect, useEffect, useRef, type ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Moon, Sun, ArrowRight } from "lucide-react";
import "./stage.css";
import { moveAssessmentScene } from '../lib/assessment-motion';

export function moveStep(back: boolean, update: () => void) {
  moveAssessmentScene(back, update, true);
}

function Signal({step}:{step:number}){
 const svg=useRef<SVGSVGElement>(null);
 const [geometry,setGeometry]=useState<{w:number;h:number;x:number;y:number;points:{x:number;y:number;active:boolean}[]}|null>(null);
 useLayoutEffect(()=>{
  const layer=svg.current,host=layer?.parentElement;
  if(!layer||!host)return;
  let frame=0,until=performance.now()+1450;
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
  const refresh=()=>{cancelAnimationFrame(frame);until=performance.now()+1450;frame=requestAnimationFrame(run);};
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
  useLayoutEffect(() => {
    try {
      set(localStorage.getItem("assessment-theme") === "dark");
    } catch {}
  }, []);
  useLayoutEffect(() => {
    if (position) content.current?.focus({ preventScroll: true });
  }, [position]);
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
    window.addEventListener("keydown",key);
    root.addEventListener("touchstart",begin,{passive:true});
    root.addEventListener("touchend",finish,{passive:true});
    return ()=>{observer.disconnect();window.removeEventListener("keydown",key);root.removeEventListener("touchstart",begin);root.removeEventListener("touchend",finish)};
  },[label]);
  return (
    <div ref={surface} className="cs" data-theme={dark ? "dark" : "light"}>
      <div aria-hidden="true" className="v-atmos" style={{transform:'translateX(0)'}}/>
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
        className={position ? "cs-form" : ""}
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
  const navigate = useNavigate();
  const {search} = useLocation();
  const executiveUrl = "/executive" + search;
  return (
    <Stage label="Segurança digital">
      <div key={mode || "home"} className="cs-hero" data-intro-mode={mode ? "executive" : "home"}>
        <div>
          <small>{mode ? "Diagnóstico executivo · 2 minutos" : "Diagnóstico de segurança"}</small>
          <h1>
            {mode ? (
              <>
                Clareza para
                <br />
                <em>decidir.</em>
              </>
            ) : (
              <>
                Sua empresa está<br />
                <em>realmente protegida?</em>
              </>
            )}
          </h1>
          <p>
            {mode
              ? "Em poucas perguntas, entenda quais riscos merecem atenção e por onde começar. Receba um relatório executivo para orientar suas próximas decisões."
              : "Descubra possíveis falhas na sua proteção, entenda o que merece atenção e saiba por onde começar. Ao final, receba um relatório personalizado em PDF."}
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
              <a href={executiveUrl} onClick={event => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                void navigate(executiveUrl, {motion:"forward"});
              }}>
                <b>2 min</b>
                <span>
                  <strong>Essencial</strong>Uma visão rápida da segurança da sua empresa, com os principais pontos de atenção e recomendações práticas. Sem exigir conhecimento técnico.
                </span>
                <ArrowRight />
              </a>
              <button onClick={choose}>
                <b>5 min</b>
                <span>
                  <strong>Completo</strong>Quer ir além? Responda perguntas mais detalhadas e receba uma análise aprofundada do seu ambiente, com recomendações e referências técnicas.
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
