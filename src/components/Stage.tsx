import { useState, useEffect, useRef, type ReactNode } from "react";
import { Moon, Sun, ArrowRight } from "lucide-react";
import "./stage.css";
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
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      set(localStorage.getItem("assessment-theme") === "dark");
    } catch {}
  }, []);
  useEffect(() => {
    if (position) content.current?.focus({ preventScroll: true });
  }, [position]);
  return (
    <div className="cs" data-theme={dark ? "dark" : "light"}>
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
          <progress value={position} max={total} aria-label="Progresso" />
          <small>
            {String(position).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </small>
        </div>
      ) : null}
      <div
        key={position}
        ref={content}
        tabIndex={-1}
        className={position ? "cs-form cs-in" : ""}
        style={{ "--move": back ? "-13px" : "13px" } as React.CSSProperties}
      >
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
      <div className="cs-hero">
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
