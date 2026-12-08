import { expect, test, vi } from "vitest";
import { listUnits } from "../api/gen/contract";
import { unitsByIds } from "./lists";

vi.mock("../api/gen/contract", () => ({ listUnits: vi.fn(() => Promise.resolve({ items: [] })) }));

test("объекты по uid: за раз не больше предела сервера", async () => {
  await unitsByIds(["a", "b", "c"], 2);
  expect(vi.mocked(listUnits).mock.calls.map(([params]) => params?.ids)).toEqual(["a,b", "c"]);
});
