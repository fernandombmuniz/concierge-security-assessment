import { flushSync } from 'react-dom';
import '../components/assessment-motion.css';

type SceneUpdate = () => void;
type ActiveScene = { transition: ViewTransition; committed: boolean; required: boolean; finished: Promise<void> };
let active: ActiveScene | undefined;
let pending: SceneUpdate | undefined;

function scrollToStart() {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

function allowsMotion() {
  return typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The same opaque, single-viewport lateral reveal as Concierge Experience.
 * API calls finish before this function is invoked. Route commits stay inside
 * the capture until their destination has rendered.
 */
function startScene(back: boolean, update: () => void | Promise<void>, required = false): Promise<void> {
  if (!allowsMotion()) return Promise.resolve().then(update);
  const root = document.documentElement;
  root.setAttribute('data-assessment-transition', back ? 'back' : 'forward');
  let scene: ActiveScene;
  let ran = false;
  const commit = async () => {
    ran = true;
    await update();
    scene.committed = true;
  };
  try {
    const transition = document.startViewTransition(commit);
    scene = { transition, committed: false, required, finished: Promise.resolve() };
    active = scene;
    void transition.ready.catch(() => {});
    scene.finished = transition.finished.catch(() => {}).then(() => {
      if (active !== scene) return;
      active = undefined;
      const next = pending;
      pending = undefined;
      root.removeAttribute('data-assessment-transition');
      if (next) next();
    });
    return transition.updateCallbackDone;
  } catch (error) {
    root.removeAttribute('data-assessment-transition');
    if (ran) return Promise.reject(error);
    return Promise.resolve().then(update);
  }
}

export function moveAssessmentScene(back: boolean, update: SceneUpdate, scrollTop = false, absolute = false) {
  const run = () => {
    flushSync(update);
    if (scrollTop) scrollToStart();
  };
  if (active) {
    // Do not interrupt a route or confirmed submission before it commits.
    if (!active.committed && (active.required || !absolute)) return;
    pending = run;
    active.transition.skipTransition();
    return;
  }
  if (!allowsMotion()) { run(); return; }
  void startScene(back, run).catch(error => console.error('Falha na transição do diagnóstico:', error));
}

async function settleCurrent() {
  for (;;) {
    const scene = active;
    if (!scene) return;
    pending = undefined;
    scene.transition.skipTransition();
    await scene.finished;
  }
}

/** Confirmed start/completion must never be discarded as repeated click input. */
export async function moveAssessmentCommit(back: boolean, update: SceneUpdate) {
  await settleCurrent();
  await startScene(back, () => { flushSync(update); scrollToStart(); }, true);
}

/** Wait for the actual screen, not an intermediate loading placeholder. */
function waitForDestination(selector: string): Promise<void> {
  if (document.querySelector(selector)) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => { observer.disconnect(); window.clearTimeout(timeout); resolve(); };
    const observer = new MutationObserver(() => { if (document.querySelector(selector)) finish(); });
    const timeout = window.setTimeout(finish, 1400);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true });
  });
}

export async function moveAssessmentRoute(back: boolean, navigate: () => Promise<unknown>, selector: string) {
  await settleCurrent();
  await startScene(back, async () => {
    await navigate();
    await waitForDestination(selector);
    scrollToStart();
  }, true);
}
