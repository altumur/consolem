import { expect, test } from "vitest";
import { buildGraph, defaultLevel } from "./graph";
import { hold, pointsOf, release, setGraph, step, type Motion } from "./motion";

const domain = { uid: "d", name: "Домен", offline: false };
const server = (uid: string, name: string) => ({ uid, name, offline: false });
const servers = [
  server("1", "Центр/Офис"),
  server("2", "Периметр/Пост"),
  server("3", "Парк/Вход"),
  server("4", "Один"),
];
const via = new Map([["Парк", "Периметр"]]);
const build = (level: number, open: string[] = []) =>
  buildGraph({ domain, servers, via, level, open: new Set(open) }).nodes.map((n) => n.name);

test("уровни: кластеры, их серверы, всё", () => {
  expect(build(1)).toEqual(["Домен", "Центр", "Периметр"]);
  expect(build(2)).toEqual(["Домен", "Центр", "Периметр", "Офис", "Пост", "Один", "Парк"]);
  expect(build(3)).toHaveLength(8);
});
test("раскрытый кластер показывает свои серверы на любом уровне", () => {
  expect(build(1, ["cluster:Парк"])).toContain("Вход");
});
test("кластер за ретранслятором связан с ним, а не с доменом", () => {
  const { edges } = buildGraph({ domain, servers, via, level: 2, open: new Set() });
  expect(edges).toContainEqual(["cluster:Периметр", "cluster:Парк"]);
});
test("ретрансляторы по кругу не вешают консоль", () => {
  const loop = new Map([
    ["Парк", "Периметр"],
    ["Периметр", "Парк"],
  ]);
  expect(buildGraph({ domain, servers, via: loop, level: 3, open: new Set() }).nodes).toHaveLength(8);
});
test("кластер один — кластеров на схеме нет", () => {
  const { nodes } = buildGraph({ domain, servers: servers.slice(0, 1), via, level: 1, open: new Set() });
  expect(nodes.map((n) => n.name)).toEqual(["Домен", "Офис"]);
});
test("сервер виден на своей схеме", () => {
  expect([defaultLevel(null, via), defaultLevel("Центр/Офис", via), defaultLevel("Парк/Вход", via)]).toEqual([1, 2, 3]);
});
function start(): Motion {
  const graph = buildGraph({ domain, servers, via, level: 3, open: new Set() });
  const motion: Motion = { graph, bodies: new Map(), force: 1 };
  expect(setGraph(motion, graph)).toBe(true);
  return motion;
}
const settle = (motion: Motion) => {
  let steps = 0;
  while (step(motion)) steps++;
  return steps;
};
test("схема доезжает и встаёт, узлы не слипаются", () => {
  const motion = start();
  expect(settle(motion)).toBeGreaterThan(100);
  const points = [...pointsOf(motion).values()];
  for (const [i, p] of points.entries())
    for (const q of points.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(8);
  expect(setGraph(motion, motion.graph)).toBe(false);
});
test("узел ведут — сосед тянется следом", () => {
  const motion = start();
  settle(motion);
  const before = pointsOf(motion).get("d");
  hold(motion, "cluster:Центр", { x: 400, y: 0 });
  for (let i = 0; i < 30; i++) step(motion);
  expect(pointsOf(motion).get("cluster:Центр")).toEqual({ x: 400, y: 0 });
  expect(pointsOf(motion).get("d")?.x).toBeGreaterThan((before?.x ?? 0) + 5);
  release(motion, "cluster:Центр");
  settle(motion);
  expect(pointsOf(motion).get("cluster:Центр")?.x).toBeLessThan(390);
});
