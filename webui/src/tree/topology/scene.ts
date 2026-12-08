import { createStore, type StoreApi } from "zustand/vanilla";
import type { Graph, Point } from "./graph";
import { hold, pointsOf, release, setGraph, step, type Motion } from "./motion";

export interface Camera extends Point {
  zoom: number;
}
interface Look {
  points: ReadonlyMap<string, Point>;
  /** Что показать целиком, пока человек не сдвинул схему сам */
  whole: readonly Point[];
  camera: Camera | null;
}
/** Схема на экране: движется кадрами, пока не встанет. */
export interface Scene {
  look: StoreApi<Look>;
  show: (graph: Graph) => void;
  stop: () => void;
  hold: (id: string, to?: Point) => void;
  release: (id: string) => void;
}
function createScene(): Scene {
  const motion: Motion = { graph: { nodes: [], edges: [] }, bodies: new Map(), force: 0 };
  const look = createStore<Look>(() => ({ points: new Map(), whole: [], camera: null }));
  let frame = 0;
  const run = () => {
    frame = 0;
    if (!step(motion)) return;
    look.setState({ points: pointsOf(motion) });
    frame = requestAnimationFrame(run);
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(run);
  };
  return {
    look,
    show(graph) {
      const fresh = setGraph(motion, graph);
      const points = pointsOf(motion);
      look.setState({ points, ...(fresh && { whole: [...points.values()], camera: null }) });
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      // Карточку закрыли, пока узел вели
      for (const id of motion.bodies.keys()) release(motion, id);
    },
    hold(id, to) {
      hold(motion, id, to);
      wake();
    },
    release(id) {
      release(motion, id);
    },
  };
}

// Схема домена одна на его карточку и карточки серверов: узлы и масштаб переходят с карточки на карточку
const scenes = new Map<string, Scene>();
export function sceneOf(id: string): Scene {
  const scene = scenes.get(id) ?? createScene();
  scenes.set(id, scene);
  return scene;
}
