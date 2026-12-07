import { expect, test } from "vitest";
import type { Unit } from "../api/gen/contract.schemas";
import { parentsFirst } from "./apply";

const at = (uid: string, name: string, parentId: string | null = null) => ({
  unit: { uid, name, parentId } as Unit,
  rows: [],
});

test("порядок плана: по имени, дети — после родителя", () => {
  const list = [at("s", "А поток", "c"), at("x", "Б"), at("c", "Камера")];
  expect(parentsFirst(list).map((p) => p.unit.uid)).toEqual(["x", "c", "s"]);
});
