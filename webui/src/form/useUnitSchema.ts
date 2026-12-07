import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { getUnitSchema } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { same, shown, type Draft } from "../core/draft/draft";
import { useDrafts } from "../core/draft/drafts";
import { useSystem } from "../core/kinds/SystemProvider";
import { asFields, solve, unknownFields, type FieldSchema } from "./schema";

/** Схема объекта: своя (schemaPerUnit) или вида. Описания вида нет — свойства как пришли. undefined — ещё читается. */
export function useUnitSchema(unit: Unit): FieldSchema | undefined {
  const { kinds, can } = useSystem();
  const kind = kinds.get(unit.kind);
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const own = kind?.schemaPerUnit === true && can("getUnitSchema");
  const read = useQuery({
    queryKey: ["unit", unit.uid, "schema", unit.version],
    enabled: own,
    placeholderData: (was) => was,
    queryFn: () => getUnitSchema(unit.uid),
  });
  return useMemo(() => {
    if (!kind) return unknownFields(unit.properties);
    const all = asFields(kind.schema);
    const now = solve(all, unit.properties);
    if (own && read.isPending) return undefined;
    const base = own && read.data ? withExamples(asFields(read.data), now) : now;
    return draft ? reopen(base, now, solve(all, draftValues(unit, draft))) : base;
  }, [kind, own, read.data, read.isPending, unit, draft]);
}

/** Свойства с черновиком. */
export function draftValues(unit: Unit, draft: Draft | undefined): Record<string, unknown> {
  const names = new Set([...Object.keys(unit.properties), ...(draft?.edits ?? []).map((e) => e.path[1] ?? "")]);
  return Object.fromEntries([...names].map((name) => [name, shown(unit, draft, ["properties", name])]));
}

// Сервер отдаёт решённую схему без вариантов моделей: их берём из описания вида
function withExamples(server: FieldSchema, local: FieldSchema): FieldSchema {
  const properties = Object.fromEntries(
    Object.entries(server.properties ?? {}).map(([name, p]) => {
      const examples = p.examples ?? local.properties?.[name]?.examples;
      return [name, examples ? { ...p, examples } : p];
    }),
  );
  return { ...server, properties };
}

/** Поля, которые черновик открыл, закрыл или изменил, — по новым значениям; остальные — как у сервера. */
function reopen(server: FieldSchema, before: FieldSchema, after: FieldSchema): FieldSchema {
  const properties = { ...server.properties };
  for (const [name, p] of Object.entries(after.properties ?? {}))
    if (!same(before.properties?.[name], p)) properties[name] = p;
  return { ...server, properties };
}
