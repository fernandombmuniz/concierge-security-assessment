import { flushSync } from 'react-dom';
import '../components/assessment-motion.css';

type SceneUpdate = () => void;
type ActiveScene = { transition: ViewTransition; committed: boolean };
let active: ActiveScene | undefined;
let pending: SceneUpdate | undefined;

/** Same single-viewport reveal as Concierge Experience V33.4.
 * Only committed scene changes are animated; network requests remain outside it.
 */
export function moveAssessmentScene(back: boolean, update: SceneUpdate, scrollTop = false, absolute = false) {
  const run = () => {
    flushSync(update);
    if (scrollTop) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };
  if (typeof document.startViewTransition !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    run();
    return;
  }

  if (active) {
    // Ignore repeated relative input on the outgoing scene before its DOM update.
    // Absolute chapter selection keeps the latest destination without stacked captures.
    if (active.committed || absolute) {
      pending = run;
      active.transition.skipTransition();
    }
    return;
  }

  const root = document.documentElement;
  root.setAttribute('data-assessment-transition', back ? 'back' : 'forward');
  const clear = () => root.removeAttribute('data-assessment-transition');
  try {
    let scene: ActiveScene;
    const transition = document.startViewTransition(() => {
      run();
      scene.committed = true;
    });
    scene = { transition, committed: false };
    active = scene;
    void transition.ready.catch(() => {});
    void transition.finished.catch(() => {}).finally(() => {
      if (active !== scene) return;
      active = undefined;
      const next = pending;
      pending = undefined;
      try {
        if (next) next();
      } finally {
        clear();
      }
    });
  } catch {
    clear();
    run();
  }
}
