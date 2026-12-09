import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { otherGroups } from "../add/entries";
import { asFields, defaults, type FieldSchema } from "../schema";

const LABELS = ["email", "export", "spk", "input.keyboard"] as const;
const ABOUT = ["email", "sms", "export", "spk", "input.keyboard", "recognizer.ext", "tracker.global"] as const;
const SERVER_DETECTORS = "detsrv";
const isIn = <T extends string>(list: readonly T[], kind: string): kind is T => list.some((k) => k === kind);

/** Не больше одной на сервере: признака в описании вида нет */
export const onePerServer = (kind: string) => kind === "spk";
export const isKeyboard = (kind: string) => kind === "input.keyboard";

const groupIn = (kinds: System["kinds"], kind: string) =>
  kinds.get(kind)?.["x-ui-category"]?.find((c) => (c.view as string | undefined) === "sys")?.group ?? "svc";

/** Детекторы, которые создают у сервера: внешний распознаватель, мультикамерный трекер. */
export const serverDetectors = ({ kinds, can }: System): string[] =>
  can("createUnits")
    ? [...kinds.values()]
        .filter((k) => k.capabilities?.includes("create") && groupIn(kinds, k.kind) === SERVER_DETECTORS)
        .map((k) => k.kind)
    : [];

/** Что спросить при создании; у незнакомой службы — обязательное. */
const ASK: Partial<Record<string, readonly string[]>> = {
  spk: ["playbackMode", "volume"],
  "input.keyboard": ["model", "port"],
  export: ["path"],
  email: ["smtp"],
  sms: [],
};

/** Службы, которые можно завести на сервере. */
export const serviceKinds = (system: System): readonly string[] =>
  otherGroups(system, { kind: [...system.kinds.keys()].find((k) => isOf(system, k, "vms.server/1")) ?? "" }).find(
    (g) => g.id === "service",
  )?.kinds ?? [];

/** Подписи и поля служб в мастере. */
export function useServiceKinds() {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const { kinds } = system;
  const schemaOf = (kind: string): FieldSchema => {
    const full = asFields(kinds.get(kind)?.schema);
    const names = ASK[kind] ?? (full.required ?? []).filter((n) => n !== "serverId");
    const own = { export: t("svc.folder"), email: t("svc.smtp") };
    return {
      // У знакомых видов обязательное заполнено сразу
      required: ASK[kind] ? [] : [...names],
      properties: Object.fromEntries(
        names.flatMap((n, i) => {
          const p = full.properties?.[n];
          const label = isIn(["export", "email"] as const, kind) ? { "x-label": { text: own[kind], lang: "" } } : {};
          return p ? [[n, { ...p, ...label, "x-ui-order": i }]] : [];
        }),
      ),
    };
  };
  return {
    schemaOf,
    valuesOf: (kind: string): Record<string, unknown> => {
      const { playbackMode, volume, model, port, path } = schemaOf(kind).properties ?? {};
      return {
        ...(playbackMode && { playbackMode: playbackMode.enum?.find((v) => v !== "disabled") }),
        ...(volume && { volume: volume.maximum ?? 100 }),
        ...(model && { model: model.enum?.[0] }),
        ...(port && { port: port.examples?.[0] ?? "" }),
        ...(path && { path: "D:\\Export" }),
        ...defaults(schemaOf(kind)),
      };
    },
    label: (kind: string) => (isIn(LABELS, kind) ? t(`svc.kind.${kind}`) : text(kinds.get(kind)?.label) || kind),
    about: (kind: string) => (isIn(ABOUT, kind) ? t(`svc.about.${kind}`) : ""),
    /** Группы мастера: службы и то, чью группу объявил сам сервер */
    groups: (list: readonly string[]) => {
      const groupOf = (kind: string) => groupIn(kinds, kind);
      const ids = [...new Set(list.map(groupOf))];
      return ids
        .filter((id) => id !== SERVER_DETECTORS || ids.length === 1)
        .toSorted((a, b) => Number(b === "svc") - Number(a === "svc"))
        .map((id) => {
          const own = list.filter((k) => groupOf(k) === id);
          const order = (k: string) => (isIn(ABOUT, k) ? ABOUT.indexOf(k) : ABOUT.length);
          const first = kinds.get(own[0] ?? "");
          const known = id === "svc" ? t("tree.group.svcs") : id === SERVER_DETECTORS ? t("svc.detsrv") : "";
          const label = known || text(first?.labelPlural) || text(first?.label) || id;
          return { id, label, kinds: own.toSorted((a, b) => order(a) - order(b)) };
        });
    },
  };
}
