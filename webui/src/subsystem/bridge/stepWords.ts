import { getUnit } from "../../core/api/gen/contract";
import type { OperationItemRequest, Unit } from "../../core/api/gen/contract.schemas";
import { fieldLabel } from "../fieldLabel";
import { isRecord } from "../messages";
import { kindLabel, type BridgeContext } from "./context";

const MAX = 60;
const short = (v: unknown) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > MAX ? `${s.slice(0, MAX - 1)}…` : s;
};
const nested = (children: unknown): number =>
  Array.isArray(children)
    ? children.reduce<number>((n, c) => n + 1 + nested(isRecord(c) ? c["children"] : null), 0)
    : 0;

/** Строка плана: что делает шаг страницы и что станет. Человек видит всё, что страница изменит. */
export async function stepWords(
  ctx: BridgeContext,
  { createUnit, delete: gone, move, params, folders, patch }: OperationItemRequest,
  unit: Unit | undefined,
): Promise<{ label: string; result: string }> {
  const { t } = ctx;
  const name = unit?.name ?? "";
  if (createUnit)
    return {
      label: t("page.step.create", { kind: kindLabel(ctx, createUnit.kind), name: createUnit.name ?? "—" }),
      result: t("page.step.created", { n: nested(createUnit.children) }),
    };
  if (gone) return { label: t("page.step.delete", { name }), result: t("page.step.deleted") };
  if (move !== undefined) {
    // Без родителя — в корень области: названной в параметрах или своей
    const domain = typeof params?.["domainId"] === "string" ? params["domainId"] : unit?.domainId;
    const target = move ?? domain;
    const parent = target ? (await getUnit(target)).name : "—";
    return { label: t("page.step.move", { name, parent }), result: parent };
  }
  if (folders)
    return { label: t("page.step.folders", { name }), result: t("page.step.foldersCount", { n: folders.length }) };
  return { label: t("page.step.patch", { name }), result: patch ? patchWords(ctx, patch, unit) : "" };
}

function patchWords(
  { t, text, system }: BridgeContext,
  patch: NonNullable<OperationItemRequest["patch"]>,
  unit?: Unit,
) {
  const schema = system().kinds.get(unit?.kind ?? "")?.schema;
  const value = (name: string, v: unknown) =>
    t("page.step.value", { label: name, value: v === null ? t("page.step.clear") : short(v) });
  return [
    ...(patch.name === undefined ? [] : [value(t("card.name"), patch.name)]),
    ...Object.entries(patch.properties ?? {}).map(([key, v]) => value(text(fieldLabel(schema, key)), v)),
    ...(patch.folders ? [t("page.step.inFolders")] : []),
  ].join(", ");
}
