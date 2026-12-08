import type { Graph, Point } from "./graph";

interface Body extends Point {
  vx: number;
  vy: number;
  /** Узел держит человек */
  held: boolean;
}
/** Движение схемы: узлы отталкиваются, связи стягивают, сила затухает. */
export interface Motion {
  graph: Graph;
  bodies: Map<string, Body>;
  /** Сколько силы осталось: с нею затухает и движение */
  force: number;
}
const FADE = 0.985;
const STILL = 0.004;
const MAX_SPEED = 40;
// Столько шагов — до первого кадра: схема сразу разложена и доезжает на глазах
const AHEAD = 120;

/** Схема приходит в движение. Прежние узлы стоят, где стояли; есть новый — true: схему надо показать целиком. */
export function setGraph(motion: Motion, graph: Graph): boolean {
  const { bodies } = motion;
  motion.graph = graph;
  const fresh = graph.nodes.some(({ id }) => !bodies.has(id));
  graph.nodes.forEach(({ id }, i) => {
    if (bodies.has(id)) return;
    const far = 20 + 6 * i;
    bodies.set(id, { x: Math.cos(i * 2.4) * far, y: Math.sin(i * 2.4) * far, vx: 0, vy: 0, held: false });
  });
  motion.force = fresh ? 1 : Math.max(motion.force, 0.02);
  if (fresh) for (let i = 0; i < AHEAD; i++) step(motion);
  return fresh;
}

/** Один шаг; false — схема уже стоит. */
export function step(motion: Motion): boolean {
  const { graph, bodies, force } = motion;
  if (force <= STILL) return false;
  const all = graph.nodes.flatMap(({ id }) => bodies.get(id) ?? []);
  all.forEach((p, i) => {
    for (let j = i + 1; j < all.length; j++) {
      const q = all[j];
      if (!q) continue;
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const far = Math.max(25, dx * dx + dy * dy);
      if (far > 90_000) continue;
      const push = (220 / far) * force;
      p.vx += dx * push;
      p.vy += dy * push;
      q.vx -= dx * push;
      q.vy -= dy * push;
    }
  });
  const degree = new Map<string, number>();
  for (const id of graph.edges.flat()) degree.set(id, (degree.get(id) ?? 0) + 1);
  for (const [a, b] of graph.edges) {
    const p = bodies.get(a);
    const q = bodies.get(b);
    if (!p || !q) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const length = Math.hypot(dx, dy) || 1;
    const pull = ((length - 34) * 0.07 * force) / length;
    // Узел со многими связями тяжелее: иначе сотни связей разом утащат его
    const share = (degree.get(b) ?? 0) / ((degree.get(a) ?? 0) + (degree.get(b) ?? 0));
    p.vx += dx * pull * share;
    p.vy += dy * pull * share;
    q.vx -= dx * pull * (1 - share);
    q.vy -= dy * pull * (1 - share);
  }
  for (const p of all) {
    if (p.held) {
      p.vx = p.vy = 0;
      continue;
    }
    p.vx = (p.vx - p.x * 0.004 * force) * 0.82;
    p.vy = (p.vy - p.y * 0.004 * force) * 0.82;
    const speed = Math.hypot(p.vx, p.vy);
    const slow = speed > MAX_SPEED ? MAX_SPEED / speed : 1;
    p.vx *= slow;
    p.vy *= slow;
    p.x += p.vx;
    p.y += p.vy;
  }
  motion.force *= FADE;
  return true;
}

export function pointsOf({ graph, bodies }: Motion): Map<string, Point> {
  return new Map(
    graph.nodes.flatMap(({ id }) => {
      const body = bodies.get(id);
      return body ? [[id, { x: body.x, y: body.y }]] : [];
    }),
  );
}

/** Человек взял узел или ведёт его: соседи тянутся следом. */
export function hold(motion: Motion, id: string, to?: Point) {
  const body = motion.bodies.get(id);
  if (!body) return;
  Object.assign(body, to, { held: true, vx: 0, vy: 0 });
  motion.force = Math.max(motion.force, to ? 0.3 : 0.5);
}
export function release(motion: Motion, id: string) {
  const body = motion.bodies.get(id);
  if (body) body.held = false;
}
