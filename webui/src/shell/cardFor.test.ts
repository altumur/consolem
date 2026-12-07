import { expect, test } from "vitest";
import type { Unit } from "../core/api/gen/contract.schemas";
import type { ProfileCard } from "../core/kinds/card";
import type { System } from "../core/kinds/system";
import { cardFor } from "./cardFor";

const system = { kinds: new Map([["cam", { implements: ["vms.camera/1"] }]]) } as unknown as System;
const unit = { uid: "1", kind: "cam" } as Unit;
const card = (tabs: string[]): ProfileCard => ({
  for: "vms.camera/1",
  tabs: () => tabs.map((id) => ({ id, label: "card.main" })),
  Card: () => null,
});

test("есть карточка профиля — она; нет её или вкладок — форма по схеме", () => {
  const own = card(["gen"]);
  expect(cardFor(system, unit, [own])).toBe(own);
  expect(cardFor(system, unit, [])).toBeNull();
  expect(cardFor(system, unit, [card([])])).toBeNull();
  expect(cardFor(system, { ...unit, kind: "незнакомый" }, [own])).toBeNull();
});
