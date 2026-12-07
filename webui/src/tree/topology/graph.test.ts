import { expect, test } from "vitest";
import { buildGraph, defaultLevel, layOut } from "./graph";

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
test("раскладка одинакова и узлы не слипаются", () => {
  const graph = buildGraph({ domain, servers, via, level: 3, open: new Set() });
  const points = [...layOut(graph).values()];
  expect([...layOut(graph).values()]).toEqual(points);
  for (const [i, p] of points.entries())
    for (const q of points.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(8);
});
