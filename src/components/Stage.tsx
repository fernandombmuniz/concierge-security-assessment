import { useState, useEffect, useRef, type ReactNode } from "react";
import { Moon, Sun, ArrowRight } from "lucide-react";
import "./stage.css";
import { flushSync } from "react-dom";

// Only the question travels. Consent, saving and submission keep their own handlers.
export function moveStep(back: boolean, update: () => void) {
  const root = document.documentElement;
  if (
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    window.scrollY > 12
  ) {
    update();
    return;
  }
  if (root.dataset["csMoving"]) return;
  root.dataset["csMoving"] = back ? "back" : "next";
  const clear = () => {
    delete root.dataset["csMoving"];
  };
  const transition = document.startViewTransition(() => {
    flushSync(update);
    document.querySelector(".cs-form")?.setAttribute("data-entered", "true");
  });
  transition.finished.then(clear, clear);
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
        ref={content}
        tabIndex={-1}
        className={position ? "cs-form cs-in" : ""}
        style={{ "--move": back ? "-42px" : "42px" } as React.CSSProperties}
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
