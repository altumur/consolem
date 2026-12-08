import { useQuery } from "@tanstack/react-query";
import { getUnit, listRules, listUnits } from "../../../core/api/gen/contract";
import type { Rule, Unit, UnitKind } from "../../../core/api/gen/contract.schemas";
import { useDomainChoice } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import type { System } from "../../../core/kinds/system";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { allPages } from "../../../core/units/queries";
import { asFields, type FieldSchema } from "../../schema";
import { asEvents, eventsOf, type DetectorEvent } from "../events";
import type { WizardDraft } from "./draft";
import { choicesOf, refusalOf, worldOf, type Choice, type World } from "./plan";
import { suits } from "./rules";

const NONE: readonly Unit[] = [];
const readAll = (profile: string, domainId: string | null) =>
  allPages((page) => listUnits({ implements: profile, limit: 1000, ...(domainId && { domainId }), ...page }));

/** Вид детектора, который создаёт оператор. */
export function detectorKind({ kinds, can }: System): UnitKind | undefined {
  if (!can("createOperation")) return undefined;
  return [...kinds.values()].find(
    (k) => k.implements?.includes("vms.detector/1") && k.capabilities?.includes("create") && k.createParents?.length,
  );
}
/** Под объектом этого вида мастер создаёт детекторы. */
export const takesDetectors = (system: System, kind: string) =>
  detectorKind(system)?.createParents?.includes(kind) === true;

type NamedEvent = DetectorEvent & { label: string; ends: boolean };
export interface WizardPlan {
  ready: boolean;
  error: unknown;
  kind: UnitKind;
  schema: FieldSchema;
  /** Камеры, из которых выбирают */
  cameras: readonly Unit[];
  names: { servers: ReadonlyMap<unknown, string>; folders: ReadonlyMap<unknown, string> };
  choices: Choice[];
  choice: Choice | null;
  world: World;
  /** Почему камера не подходит; "" — подходит */
  why: (choice: Choice, camera: Unit) => string;
  /** Камеры, которые получат детектор */
  fit: Unit[];
  /** Причина — сколько выбранных камер пропустим */
  skipped: ReadonlyMap<string, number>;
  /** События нового детектора */
  events: NamedEvent[];
  eventsOf: (choice: Choice) => NamedEvent[];
  /** Можно ли вообще завести правило */
  withRules: boolean;
  /** Правила, которые уже ждут такое событие */
  rules: Rule[];
}

/** Что известно мастеру: чтение системы и выбор человека. */
export function usePlan(draft: WizardDraft, kind: UnitKind): WizardPlan {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const domain = useDomainChoice();
  const only = draft.camera?.uid ?? null;
  const read = useQuery({
    queryKey: ["detectorWizard", only, domain],
    staleTime: 0,
    queryFn: async () => {
      const [cameras, detectors, servers, folders] = await Promise.all([
        only ? getUnit(only).then((u) => [u]) : readAll("vms.camera/1", domain),
        readAll("vms.detector/1", only ? null : domain),
        readAll("vms.server/1", null),
        only ? [] : readAll("core.folder/1", domain),
      ]);
      // Мешает и детектор чужой камеры того же сервера, а сервер детектора — сервер его камеры
      const parents = detectors.flatMap((d) => (only && d.properties["analyticsKind"] ? (d.parentId ?? []) : []));
      const near = parents.length ? await listUnits({ ids: [...new Set(parents)].join(","), limit: 1000 }) : null;
      return { cameras, detectors, servers, folders, near: [...cameras, ...(near?.items ?? [])] };
    },
  });
  const rules = useQuery({
    queryKey: ["rules", "detectorWizard"],
    enabled: system.can("listRules"),
    queryFn: async () => (await listRules()).items,
  });

  const schema = asFields(kind.schema);
  const label = (field: string, code: string) => text(schema.properties?.[field]?.["x-enum-labels"]?.[code]) || code;
  const cameras = (read.data?.cameras ?? NONE)
    .filter((c) => kind.createParents?.includes(c.kind))
    .toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const servers = read.data?.servers ?? NONE;
  const field: (FieldSchema & { "x-conflicts"?: World["conflicts"] }) | undefined =
    schema.properties?.["analyticsKind"];
  const world = worldOf(read.data?.near ?? NONE, read.data?.detectors ?? NONE, servers, field?.["x-conflicts"]);
  const choices = choicesOf(schema, cameras, label);
  const choice = choices.find((c) => c.key === draft.choice) ?? null;

  const why = (what: Choice, camera: Unit) => {
    const refusal = refusalOf(what, camera, world);
    if (!refusal) return "";
    return refusal.code === "clash"
      ? t("det.wz.no.clash", { name: refusal.unit.name })
      : t(`det.wz.no.${refusal.code}`);
  };
  const fit: Unit[] = [];
  const skipped = new Map<string, number>();
  const chosen = new Set(draft.cameras);
  for (const camera of choice ? cameras.filter((c) => chosen.has(c.uid)) : []) {
    const reason = choice ? why(choice, camera) : "";
    if (reason) skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
    else fit.push(camera);
  }

  const known = system.kinds.get(kind.createParents?.[0] ?? "");
  const eventsBy = (what: Choice) =>
    eventsOf(what.values, asEvents(schema)).map((e) => {
      const about = known?.events?.find((x) => x.id === e.event);
      return { ...e, label: text(about?.label) || e.event, ends: about?.ends === true };
    });
  const events = choice ? eventsBy(choice) : [];
  return {
    ready: read.isSuccess,
    error: read.error,
    kind,
    schema,
    cameras,
    names: {
      servers: new Map(servers.map((u) => [u.uid, u.name])),
      folders: new Map((read.data?.folders ?? NONE).map((u) => [u.uid, u.name])),
    },
    choices,
    choice,
    world,
    why,
    fit,
    skipped,
    events,
    eventsOf: eventsBy,
    withRules: system.can("createRule") && known?.actions?.some((a) => a.id === "record" && a.ruleAction) === true,
    rules: system.can("putRule") ? (rules.data ?? []).filter((r) => suits(r, events)) : [],
  };
}
