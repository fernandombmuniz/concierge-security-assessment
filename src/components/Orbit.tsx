import {decision} from '../lib/decision-reading';
import { useState,useLayoutEffect,useRef, type ReactNode } from "react";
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
}: {
  model: AssessmentReportModel;
  print?: boolean;
  chapter?: string;
  renderDetail?: (control: ReportControl) => ReactNode;
}) {
  const ringNode=useRef<HTMLDivElement>(null);
  const previous=useRef<DOMRect|null>(null);
  useLayoutEffect(()=>{
    const ring=ringNode.current;
    if(print||!ring)return;
    const before=previous.current;
    const after=ring.getBoundingClientRect();
    previous.current=after;
    if(!before||!after.width||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const dx=before.left+before.width/2-after.left-after.width/2;
    if(Math.abs(dx)<4)return;
    ring.animate([{transform:'translateX('+dx+'px) scale('+before.width/after.width+')'},{transform:'none'}],{duration:460,easing:'cubic-bezier(.22,.72,.18,1)'});
  },[chapter,print]);
  const [choice, setChoice] = useState("");
  const [focused,focus]=useState("");
  function set(group:string){setChoice(group);focus("")}
  const all = m.controls,
    groups = Array.from(new Set(all.map((c) => c.area))).sort((a,b)=>a.localeCompare(b,"pt-BR"));
  const priority =
    reportNarrative(m).priorities[0] ??
    all.find((c) => c.state === "attention") ??
    all.find((c) => c.state === "unknown") ??
    all[0];
  const current = groups.includes(choice) ? choice : priority?.area;
  if (!current) return null;
  const list = all.filter((c) => c.area === current);
  const item = list.find(c=>c.id===focused)??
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
    <div ref={ringNode} className="cs-ring">
      <svg viewBox="0 0 220 220" aria-hidden="true">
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
                stroke={current === g ? "#0090a0" : "#90a9bf"}
                strokeWidth={current === g ? 4 : 1.6}
                strokeLinecap="round"
              />
              {items.map((c, j) => {
                const [x, y] = point(start + ((j + 1) * (end - start)) / (items.length + 1));
                return (
                  <circle
                    key={c.id}
                    data-control={c.id}
                    onClick={print?undefined:(event)=>{event.stopPropagation();setChoice(g);focus(c.id);}}
                    style={print ? undefined : { animationDelay: 230 + 55 * i + 32 * j + "ms" }}
                    className={c.state}
                    cx={x}
                    cy={y}
                    r="4"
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
        <b>{n}</b> de {all.length}<br/>Em atenção<br/><small className="v12-score">Índice: {m.score === null ? "N/D" : m.score+"/100"}</small>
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
  return (
    <section className={`cs-result ${renderDetail ? "cs-result-detail" : ""}`}>
      <small>{m.company} · {m.mode==="executive"?"Executivo":"Completo"}</small>
      <h1 key={chapter}>{renderDetail ? chapter==="impact"?"Impacto na operação":chapter==="details"?"Evidências para a decisão":"Por onde começar" : lead.priorities.length?read.title:headline}</h1>
      {!renderDetail&&<div className="v-reading" aria-live="polite" key={current+choice}>
        <small>{choice?name(current):lead.priorities.length?headline:m.concern}</small>
        <p>{choice?item.title+" · "+item.informed:read.reason}</p>
        <div className="v-coverage">{all.length} controles considerados{unknown>0?' · '+unknown+' a confirmar':''} · A nota considera cada resposta, inclusive as parciais.</div>
      </div>}
      <div className="cs-split">
        <div className={groups.length === 4 ? "cs-four" : ""}>
          {ring}
          <p className="v12-orbit-hint">Selecione uma área para explorar os controles.</p>
          <div className="cs-dims">{dims}</div>
          {legend}
        </div>
        <article
          aria-live="polite"
          key={chapter + current+item.id}
          className="cs-in"
          data-initial={!choice && !renderDetail}
        >
          <span className="cs-wire" aria-hidden="true" />
          <small>Em foco · {name(current)}</small>
          {renderDetail&&list.length>1&&<div className="v-controls">{list.map((c,i)=><button key={c.id} aria-pressed={item.id===c.id} title={c.title} aria-label={c.title} onClick={()=>focus(c.id)}>{i+1}</button>)}</div>}
          {renderDetail ? (
            renderDetail(item)
          ) : (
            <>
              <h2>{item.title}</h2>
              {list.map((c) => (
                <p key={c.id}>
                  <strong>{labels[states.indexOf(c.state)]}</strong> · {c.informed}
                </p>
              ))}
              {item.state !== "not-applicable" && (
                <>
                  <hr />
                  <small>{item.state === "confirmed" ? "O que preservar" : "Próximo passo"}</small>
                  <p>{item.action}</p>
                </>
              )}
            </>
          )}
        </article>
      </div>
    </section>
  );
}
