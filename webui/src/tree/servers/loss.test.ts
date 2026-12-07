import { expect, test } from "vitest";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { lossOf } from "./loss";

const server = (ownConfig?: Record<string, number>): Unit => ({
  uid: "1",
  kind: "server",
  parentId: null,
  name: "Сервер",
  version: "1",
  properties: {},
  ...(ownConfig && { status: { observed: { ownConfig } } }),
});
const none = { macros: 0, layouts: 0, maps: 0, groups: 0, roles: 0, users: 0 };

test("складывает по серверам, нули не называет", () => {
  expect(lossOf([server({ ...none, macros: 2 }), server({ ...none, macros: 1, users: 4 })])).toEqual([
    { what: "macros", n: 3 },
    { what: "users", n: 4 },
  ]);
  expect(lossOf([server(none)])).toEqual([]);
});
test("сервер не сказал чисел — неизвестно", () => {
  expect(lossOf([server(none), server()])).toBeNull();
  expect(lossOf([server({ macros: 1 })])).toBeNull();
});
