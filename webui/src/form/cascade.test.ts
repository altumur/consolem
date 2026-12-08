import { expect, test } from "vitest";
import type { Unit } from "../core/api/gen/contract.schemas";
import { channelAfter } from "./cascade";

const unit = (uid: string, enabled: boolean): Unit => ({
  uid,
  kind: "sensor",
  name: uid,
  parentId: null,
  version: "1",
  properties: { enabled },
});
const isOn = (u: Unit) => u.properties["enabled"] === true;

test("канал включается вслед за входом и выключается вслед за последним", () => {
  const off = unit("канал", false);
  const on = unit("канал", true);
  expect(channelAfter(off, [], true, isOn)).toBe(true);
  expect(channelAfter(on, [unit("a", false)], false, isOn)).toBe(false);
  expect(channelAfter(on, [unit("a", true)], false, isOn)).toBeNull();
});
