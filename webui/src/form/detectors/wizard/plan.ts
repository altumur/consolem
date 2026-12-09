import { modelOf } from "../../../core/units/modelOf";
import type { Unit, UnitCreate } from "../../../core/api/gen/contract.schemas";
import type { FieldSchema } from "../../schema";
import type { DetectorEvent } from "../events";
import { optionsOf, rivals, type DetectorOption, type Values } from "../family";
import { polylineOf } from "../zones";
import type { Drawn, WizardDraft } from "./draft";

/** Что можно создать: вид сервера, вид аналитики или шаблон камеры. */
export interface Choice {
  key: string;
  name: string;
  /** Свойства, которые задают вид */
  values: Values;
  /** Встроенный детектор камеры */
  option: DetectorOption | null;
  /** Сколько камер умеют, какие модели (встроенный) */
  cameras: number;
  models: string[];
}

// Трекеры мастер не предлагает, как и старая консоль
const TRACKERS: ReadonlySet<string> = new Set(["tracker", "neural"]);

/** Всё, что предлагает мастер. Сначала серверные, потом то, что объявили камеры. */
export function choicesOf(
  schema: FieldSchema,
  cameras: readonly Unit[],
  label: (field: string, code: string) => string,
): Choice[] {
  const codes = (field: string) => (schema.properties?.[field]?.enum ?? []).map(String);
  const server = (key: string, field: string, code: string, values: Values): Choice => ({
    key,
    name: label(field, code),
    values,
    option: null,
    cameras: 0,
    models: [],
  });
  const byTemplate = new Map<string, Choice>();
  for (const camera of cameras)
    for (const option of optionsOf(camera)) {
      const { template, name, kind } = option;
      const values = { detectorKind: kind, builtin: true, template };
      const first: Choice = { key: `t:${template}`, name, values, option, cameras: 0, models: [] };
      const at = byTemplate.get(template) ?? first;
      const model = modelOf(camera);
      const models = model && !at.models.includes(model) ? [...at.models, model] : at.models;
      byTemplate.set(template, { ...at, cameras: at.cameras + 1, models });
    }
  return [
    ...codes("detectorKind")
      .filter((k) => k !== "other")
      .map((k) => server(`s:${k}`, "detectorKind", k, { detectorKind: k })),
    ...codes("analyticsKind")
      .filter((k) => !TRACKERS.has(k))
      .map((k) => server(`a:${k}`, "analyticsKind", k, { detectorKind: "other", analyticsKind: k })),
    ...byTemplate.values(),
  ];
}

/** Что уже есть в системе. */
export interface World {
  /** Детекторы по камере */
  byCamera: ReadonlyMap<string, readonly Unit[]>;
  /** Детекторы аналитики по серверу */
  byServer: ReadonlyMap<unknown, readonly Unit[]>;
  /** Серверы без связи */
  offline: ReadonlySet<unknown>;
  conflicts: Readonly<Record<string, readonly string[]>> | undefined;
}
export function worldOf(
  cameras: readonly Unit[],
  detectors: readonly Unit[],
  servers: readonly Unit[],
  conflicts: World["conflicts"],
): World {
  const serverOf = new Map(cameras.map((c) => [c.uid, c.properties["serverId"]]));
  const byCamera = new Map<string, Unit[]>();
  const byServer = new Map<unknown, Unit[]>();
  const add = <K>(map: Map<K, Unit[]>, key: K, unit: Unit) => {
    const list = map.get(key);
    if (list) list.push(unit);
    else map.set(key, [unit]);
  };
  for (const d of detectors) {
    if (d.parentId) add(byCamera, d.parentId, d);
    const server = d.properties["serverId"] ?? serverOf.get(d.parentId ?? "");
    if (server && d.properties["analyticsKind"]) add(byServer, server, d);
  }
  const offline = new Set(servers.filter((s) => s.status?.link === "offline").map((s) => s.uid));
  return { byCamera, byServer, offline, conflicts };
}

export type Refusal = { code: "offline" | "exists" | "unable" } | { code: "clash"; unit: Unit };
/** Чем камера не подходит; null — подходит. */
export function refusalOf({ values }: Choice, camera: Unit, world: World): Refusal | null {
  const { detectorKind, analyticsKind, template } = values;
  const own = world.byCamera.get(camera.uid) ?? [];
  const server = camera.properties["serverId"];
  const isOn = (u: Unit) => u.properties["enabled"] !== false;
  const clash = (unit: Unit | undefined): Refusal | null => (unit ? { code: "clash", unit } : null);
  if (world.offline.has(server)) return { code: "offline" };
  if (template !== undefined) {
    const option = optionsOf(camera).find((o) => o.template === template);
    if (!option) return { code: "unable" };
    if (own.some((d) => d.properties["template"] === template)) return { code: "exists" };
    return clash(own.find((d) => isOn(d) && option.conflicts.includes(String(d.properties["template"]))));
  }
  if (analyticsKind !== undefined) {
    if (own.some((d) => d.properties["analyticsKind"] === analyticsKind)) return { code: "exists" };
    const codes = rivals(world.conflicts, analyticsKind);
    const near = world.byServer.get(server) ?? [];
    return clash(near.find((d) => isOn(d) && codes.includes(String(d.properties["analyticsKind"]))));
  }
  const same = own.some((d) => d.properties["builtin"] !== true && d.properties["detectorKind"] === detectorKind);
  return same ? { code: "exists" } : null;
}

const META = { metaFrames: 15, metaThreshold: 20, metaFps: 1 };
/** Тело нового детектора. */
export function bodyOf(choice: Choice, kind: string, camera: Unit, draft: WizardDraft): UnitCreate {
  // Имя и границы чувствительности — этой камеры: у шаблона они свои у каждой модели
  const option = choice.option && optionsOf(camera).find((o) => o.template === choice.option?.template);
  const sensitivity = option?.sensitivityMin ?? null;
  return {
    kind,
    parentId: camera.uid,
    ...(camera.domainId && { domainId: camera.domainId }),
    name: option?.name ?? choice.name,
    properties: {
      ...choice.values,
      ...(choice.values["analyticsKind"] === "meta" && META),
      ...(sensitivity !== null && { sensitivity }),
      ...draft.values,
      ...draft.zones[camera.uid]?.values,
      enabled: draft.enabled,
    },
  };
}

export const needsLine = ({ values }: Choice, drawn: Drawn | undefined) =>
  values["detectorKind"] === "linecross" && polylineOf(drawn?.values["zone"]) === null;

/** Событие с камерами словами контракта. */
export const sameEvent = (a: DetectorEvent, b: { event: string; match: object }) =>
  a.event === b.event && JSON.stringify(a.match) === JSON.stringify(b.match);
