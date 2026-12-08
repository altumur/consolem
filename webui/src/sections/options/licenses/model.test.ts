import { expect, test } from "vitest";
import type { LicenseKey, Unit } from "../../../core/api/gen/contract.schemas";
import { cardsOf, checkLimits, issuesOf, limitsOf, patchOf, undoSteps } from "./model";

const domain = (uid: string, link = "online") => ({ uid, name: uid, status: { link } }) as Unit;
const key = (id: string, shares: Record<string, [number, number | null]>, total = 10): LicenseKey => ({
  id,
  serial: id,
  product: "start",
  expiresAt: null,
  state: "active",
  version: "1",
  domainIds: Object.keys(shares),
  features: [
    {
      code: "cameras",
      used: Object.values(shares).reduce((s, [used]) => s + used, 0),
      total,
      domains: Object.entries(shares).map(([domainId, [used, limit]]) => ({ domainId, used, limit })),
    },
  ],
});
const [a, b, c] = [domain("a"), domain("b"), domain("c", "offline")];

test("домен без ключа — своя карточка; ключ без доменов виден при всех доменах", () => {
  const keys = [key("k", { a: [1, null] }), key("free", {})];
  expect(cardsOf(keys, [a, b], [a, b]).map((x) => [x.id, x.state])).toEqual([
    ["k", "active"],
    ["free", "unassigned"],
    ["b", "missing"],
  ]);
  expect(cardsOf(keys, [a, b], [a]).map((x) => x.id)).toEqual(["k"]);
});

test("беды: сначала срочные", () => {
  const keys = [key("k", { a: [4, 4], c: [6, null] }), key("over", { b: [11, null] })];
  const cards = cardsOf(keys, [a, b, c], [a, b, c]);
  expect(issuesOf(cards).map((i) => [i.level, i.code])).toEqual([
    [3, "over"],
    [1, "limit"],
    [1, "full"],
    [1, "offline"],
  ]);
});

test("запись: чужие домены остаются, у одного домена лимитов нет", () => {
  const shared = key("k", { a: [1, 3], x: [1, null] });
  const limits = limitsOf(shared);
  expect(patchOf(shared, [a, b], ["a"], limits)).toEqual({
    domainIds: ["x", "a"],
    limits: [{ domainId: "a", feature: "cameras", limit: 3 }],
  });
  expect(patchOf(key("k", { a: [1, 3] }), [a], ["a"], limits).limits).toEqual([
    { domainId: "a", feature: "cameras", limit: null },
  ]);
});

test("отмена: сначала ключ, который отдаёт домен", () => {
  const before = [key("k1", { a: [1, null] }), key("k2", {})];
  const now = [key("k1", {}), key("k2", { a: [1, null] })];
  expect(undoSteps(before, now).map((k) => k.id)).toEqual(["k2", "k1"]);
  expect(undoSteps(before, before)).toEqual([]);
});

test("лимиты: сумма и что с ними не так", () => {
  const codes = (total: number, ...list: [number, number | "" | null][]) =>
    checkLimits(
      total,
      list.map(([used, limit], i) => ({ id: String(i), used, limit })),
    ).notes.map((n) => n.code);
  expect(codes(10, [5, null], [2, 3])).toEqual([]);
  expect(codes(10, [5, 4], [0, 0])).toEqual(["short", "none", "rest"]);
  expect(codes(10, [5, 8], [0, ""], [1, 8])).toEqual(["empty", "sum"]);
});
