import { moveAssessmentScene } from "../lib/assessment-motion";
import {decision,insight} from '../lib/decision-reading';
import { useState, type ReactNode } from "react";
import { MousePointerClick, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import {
  reportNarrative,
  type AssessmentReportModel,
  type ReportControl,
} from "../lib/assessment-report";
import "./stage.css";
const states = ["attention", "confirmed", "unknown", "not-applicable"] as const;
const labels = ["Em atenção", "Informado", "A confirmar", "Não se aplica"];
const count = (items: ReportControl[], state: string) =>
  items.filter((c) => c.state === state).length;
function point(a: number) {
  return [110 + 96 * Math.cos(a), 110 + 96 * Math.sin(a)];
}
export function Orbit({
  model: m,
  print = false,
  chapter = "overview",
  renderDetail,
  onExplore,
  initialId,
  guide = [],
}: {
  model: AssessmentReportModel;
  print?: boolean;
  chapter?: string;
  renderDetail?: (control: ReportControl) => ReactNode;
  onExplore?: (id:string)=>void;
  initialId?:string;
  guide?: ReportControl[];
}) {
  const [guided,setGuided]=useState(Boolean(guide.length&&!initialId));
  const [guideIndex,setGuideIndex]=useState(0);
  const guideItem=guided?guide[guideIndex]:undefined;
  const [choice, setChoice] = useState(() => m.controls.find(c=>c.id===initialId)?.area || "");
  const [focused,focus]=useState(initialId||"");
  function set(group:string){setGuided(false);setChoice(group);focus("")}
  function select(g:string,id:string){setGuided(false);setChoice(g);focus(id)}
  function explore(){if(guideItem){setChoice(guideItem.area);focus(guideItem.id)}setGuided(false)}
  const all = m.controls,
    groups = Array.from(new Set(all.map((c) => c.area))).sort((a,b)=>a.localeCompare(b,"pt-BR"));
  const priority =
    reportNarrative(m).priorities[0] ??
    all.find((c) => c.state === "attention") ??
    all.find((c) => c.state === "unknown") ??
    all[0];
  const current = guideItem?.area ?? (groups.includes(choice) ? choice : renderDetail ? priority?.area : undefined);
  if (!all.length) return null;
  const list = all.filter((c) => c.area === (current || priority?.area));
  const item = guideItem??list.find(c=>c.id===focused)??
    list.find((c) => c.id === priority?.id) ??
    list.find((c) => c.state === "attention") ??
    list.find((c) => c.state === "unknown") ??
    list[0]!;
  const lead=reportNarrative(m); const read=decision(m,lead.priorities);
  
  const n = count(all, "attention"),
    unknown = count(all, "unknown");
  const headline =
    n === 1
      ? "1 controle merece atenção."
      : n
        ? n + " controles merecem atenção."
        : unknown
          ? "Há informações a confirmar."
          : "Nenhum ponto de atenção identificado.";
  const step = (2 * Math.PI) / groups.length;
  const name = (g: string) =>
    m.mode === "executive" && g === "Dados e backup" ? "Dados e continuidade" : g;
  const legend = (
    <div className="cs-key">
      {states.map(
        (s, i) =>
          count(all, s) > 0 && (
            <span key={s}>
              <i className={s} />
              {count(all, s)} · {labels[i]}
            </span>
          ),
      )}
    </div>
  );
  const ring = (
    <div className="cs-ring">
      <svg viewBox="0 0 220 220" aria-hidden={print?true:undefined} role={print?undefined:"group"} aria-label={print?undefined:"Mapa interativo dos controles"}>
        <circle cx="110" cy="110" r="64" stroke="currentColor" strokeOpacity=".18" fill="none" />
        {groups.map((g, i) => {
          const start = (groups.length === 4 ? [3, 0, 2, 1][i]! : i) * step - Math.PI / 2 + 0.08,
            end = start + step - 0.16,
            items = all.filter((c) => c.area === g);
          return (
            <g
              key={g}
              onClick={print ? undefined : () => set(g)}
              style={{ cursor: print ? "default" : "pointer" }}
            >
              <path pathLength="1"
                style={print ? undefined : { animationDelay: i * 55 + "ms" }}
                d={"M" + point(start) + " A96 96 0 0 1 " + point(end)}
                fill="none"
                stroke={(current===g || (print&&priority?.area===g)) ? "#0090a0" : "#90a9bf"}
                strokeWidth={(current===g || (print&&priority?.area===g)) ? 4 : 1.6}
                strokeLinecap="round"
              />
              {items.map((c, j) => {
                const [x, y] = point(start + ((j + 1) * (end - start)) / (items.length + 1));
                return (
                  <circle
                    key={c.id}
                    data-control={c.id}
                    role={print?undefined:"button"} tabIndex={print?undefined:0} aria-pressed={print?undefined:current===g&&item.id===c.id} aria-label={print?undefined:c.title+" · "+labels[states.indexOf(c.state)]} onKeyDown={print?undefined:(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();select(g,c.id)}}}
                    onClick={print?undefined:(event)=>{event.stopPropagation();select(g,c.id);}}
                    style={print ? undefined : { animationDelay: 230 + 55 * i + 32 * j + "ms" }}
                    className={c.state}
                    cx={x}
                    cy={y}
                    r={print?4:(current===g&&item.id===c.id?6.6:5)}
                    stroke="var(--paper)"
                    strokeWidth="1.4"
                  >
                    <title>{c.title}</title>
                  </circle>
                );
              })}
            </g>
          );
        })}
      </svg>
      <div>
        {print?<><b>{n}</b> de {all.length}<br/>Em atenção<br/><small className="v12-score">Índice: {m.score === null ? "N/D" : m.score+"/100"}</small></>:<><b>{n}</b><span className="j14-ring-count">de {all.length} em atenção</span><span className="j14-ring-score">Índice <strong>{m.score===null?"N/D":m.score+"/100"}</strong></span></>}
      </div>
    </div>
  );
  const dims = groups.map((g) => {
    const items = all.filter((c) => c.area === g);
    const text = (
      <>
        {name(g)}
        <span>
          {states
            .map((s, i) =>
              count(items, s) ? count(items, s) + " " + labels[i]!.toLowerCase() : null,
            )
            .filter(Boolean)
            .join(" · ")}
        </span>
      </>
    );
    return print ? (
      <div key={g}>{text}</div>
    ) : (
      <button key={g} title={"Explorar "+name(g)} aria-pressed={g === current} onClick={() => set(g)}>
        {text}
      </button>
    );
  });
  if (print)
    return (
      <div className="cs-static" data-report-block="true">
        {ring}
        <div>
          <b>{headline}</b>
          <div className="cs-dims">{dims}</div>
          {legend}
        </div>
      </div>
    );
  const overview=!renderDetail;
  const facts=m.facts.filter(f=>['Computadores','Internet principal','Internet','Unidades'].includes(f.label)&&!/^Não informad/.test(f.value));
  const countInArea=count(list,'attention');
  return <section className={'v15-orbit-scene '+(overview?'v15-overview':'v15-orbit-detail')}>
    {overview?<div className="v15-overview-copy">
      <small className="v15-kicker">{m.mode==='executive'?'Diagnóstico executivo':'Diagnóstico completo'} · {m.company}</small>
      <h1>{headline}</h1>
      <p className="v15-context">{facts.map(f=>f.label+': '+f.value).join(' • ')}</p>
      {!current?<div className="v15-reading"><h2>{lead.priorities.length?'Por onde começar':'O que já está estruturado'}</h2><p>{read.reason}</p></div>:<div className="v15-reading v15-reveal" key={current+item.id}><small>{name(current)} · {countInArea?countInArea+' em atenção':count(list,'unknown')?count(list,'unknown')+' a confirmar':'Práticas informadas'}</small><h2>{item.title}</h2><p>Resposta: {insight(item).answer}</p><button type="button" className="v15-text-button" onClick={()=>onExplore?.(item.id)}>Interpretar este controle <ArrowRight size={18}/></button></div>}
      <p className="v15-method">Resultado baseado nas respostas. O índice não representa percentual de proteção ou conformidade.</p>
    </div>:null}
    <div className="v15-orbit-map">
      <div className="v15-map-heading"><MousePointerClick size={22}/><div><strong>Explore seu diagnóstico</strong><span>{guided?"Siga os destaques ou clique no gráfico.":"Clique nas áreas ou nos pontos do gráfico."}</span></div></div>
      {ring}
      <div className="cs-dims v15-dimensions">{dims}</div>
      {legend}
    </div>
    {!overview&&<article className="v15-orbit-reading" aria-live="polite">
      <div className="v15-focus-line"><span>{name(current||item.area)}</span><span className={'v15-state '+item.state}>{labels[states.indexOf(item.state)]}</span></div>
      {guide.length>0&&<div className="v16-guide">
       {guided?<><div className="v15-pager" aria-label="Destaques do diagnóstico"><button type="button" disabled={guideIndex===0} aria-label="Destaque anterior" onClick={()=>moveAssessmentScene(true,()=>setGuideIndex(i=>Math.max(0,i-1)))}><ChevronLeft size={20}/></button><span><b>Destaque {guideIndex+1} de {guide.length}</b></span><button type="button" disabled={guideIndex>=guide.length-1} aria-label="Próximo destaque" onClick={()=>moveAssessmentScene(false,()=>setGuideIndex(i=>Math.min(guide.length-1,i+1)))}><ChevronRight size={20}/></button></div><button type="button" className="v15-text-button" onClick={()=>moveAssessmentScene(false,explore)}>Explorar todos os {all.length} controles</button></>:<button type="button" className="v15-text-button" onClick={()=>moveAssessmentScene(true,()=>{setGuideIndex(0);setGuided(true)})}>Voltar aos destaques</button>}
      </div>}
      {!guided&&list.length>1&&<div className="v15-paging" aria-label="Controles desta dimensão">{list.map((c,i)=><button type="button" key={c.id} aria-pressed={item.id===c.id} title={c.title} aria-label={c.title} onClick={()=>focus(c.id)}>{String(i+1).padStart(2,'0')}</button>)}<span>{list.indexOf(item)+1} de {list.length} controles</span></div>}
      <div className="v15-reveal" key={item.id}>{renderDetail(item)}</div>
    </article>}
  </section>;
}
