import { expect, test } from "vitest";
import type { TreeNode } from "../core/api/gen/contract.schemas";
import { hasStatus } from "./nodeStatus";

const silent = (kind: string, brief: Record<string, unknown>, implemented: string[] = []): TreeNode => ({
  id: "x",
  kind,
  name: "x",
  parentId: null,
  hasChildren: false,
  implements: implemented,
  unit: { uid: "x", kind, name: "x", parentId: null, version: "1", brief, status: { link: "offline" } },
});

test("без сигнала и объект, у которого нет переключателя", () => {
  expect(hasStatus(silent("plugin", {}), "nosignal")).toBe(true);
  expect(hasStatus(silent("camera", { enabled: false }), "nosignal")).toBe(false);
});

test("нераспределённый сервер — не без сигнала", () => {
  const server = ["vms.server/1"];
  expect(hasStatus(silent("server", { allocated: true }, server), "nosignal")).toBe(true);
  expect(hasStatus(silent("server", { allocated: false }, server), "nosignal")).toBe(false);
});
