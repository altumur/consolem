import { compareText } from "../../../core/i18n/compare";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Rule, Unit, UnitKind } from "../../../core/api/gen/contract.schemas";
import { useDomainChoice } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import type { System } from "../../../core/kinds/system";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { rulesQuery } from "../../../core/rules";
import { firstUnitsQuery, unitsByIds, unitsQuery } from "../../../core/units/lists";
import { asFields, type FieldSchema } from "../../schema";
import { asEvents, eventsOf, type DetectorEvent } from "../events";
import { rivals } from "../family";
import { useFirstUnits } from "../../useFirstUnits";
import type { WizardDraft } from "./draft";
import { choicesOf, refusalOf, worldOf, type Choice, type World } from "./plan";
import { suits } from "./rules";

const NONE: readonly Unit[] = [];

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
  /** Камер больше, чем в списке: остальные находит поиск */
  more: boolean;
  query: string;
  search: (query: string) => void;
  names: { servers: ReadonlyMap<unknown, string>; folders: ReadonlyMap<unknown, string> };
  choices: Choice[];
  choice: Choice | null;
  world: World;
  /** Почему камера не подходит; "" — подходит */
  why: (choice: Choice, camera: Unit) => string;
  /** Аналитика, с которой вместе нельзя; "" — ничего не мешает */
  clash: (choice: Choice, camera: Unit) => string;
  /** Камеры, которые получат детектор */
  fit: Unit[];
  /** Причина — сколько выбранных камер пропустим */
  skipped: ReadonlyMap<string, number>;
  /** События нового детектора */
  events: NamedEvent[];
  eventsOf: (choice: Choice) => NamedEvent[];
  /** Можно ли вообще завести правило */
  withRules: boolean;
  /** Запись умеет писать в названный архив */
  toArchive: boolean;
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
  const { selectMax, pageMax, idsMax } = system.limits;
  const [query, setQuery] = useState("");
  const inDomain = domain === null ? {} : { domainId: domain };
  const listed = useFirstUnits({ implements: "vms.camera/1", ...inDomain }, selectMax, query, !only);
  const known = new Map([...(listed.base ?? NONE), ...(listed.list ?? NONE)].map((c) => [c.uid, c]));
  const servers = useQuery(unitsQuery({ implements: "vms.server/1" })).data ?? NONE;
  const folders =
    useQuery({ ...unitsQuery({ implements: "core.folder/1", ...inDomain }), enabled: !only }).data ?? NONE;
  const some = useQuery(firstUnitsQuery({ implements: "vms.detector/1", ...(!only && inDomain) }, pageMax));
  // Выбранные камеры могли и не войти в список: их нашли поиском или выбрали до перезагрузки
  const lost = listed.base || only ? draft.cameras.filter((uid) => !known.has(uid)) : [];
  const extra = useQuery({
    queryKey: ["units", "wizardCameras", lost],
    enabled: lost.length > 0,
    queryFn: () => unitsByIds(lost, idsMax),
    placeholderData: keepPreviousData,
  });
  for (const c of extra.data ?? NONE) known.set(c.uid, c);
  const chosen = new Set(draft.cameras);
  const picked = [...known.values()].filter((c) => chosen.has(c.uid));
  // Детекторов больше страницы — у выбранных камер читаем свои, иначе создадим второй такой же
  const partial = (some.data?.length ?? 0) > pageMax;
  const asked = partial ? picked.filter((c) => c.hasChildren !== false).map((c) => c.uid) : [];
  const own = useQueries({
    queries: asked.map((uid) => unitsQuery({ implements: "vms.detector/1", parentId: uid })),
  });
  const detectors = new Map([...(some.data ?? NONE), ...own.flatMap((o) => o.data ?? NONE)].map((d) => [d.uid, d]));

  const rules = useQuery({
    ...rulesQuery,
    enabled: system.can("listRules"),
  });

  const schema = asFields(kind.schema);
  const label = (field: string, code: string) => text(schema.properties?.[field]?.["x-enum-labels"]?.[code]) || code;
  const suited = (list: readonly Unit[]) =>
    list.filter((c) => kind.createParents?.includes(c.kind)).toSorted((a, b) => compareText(a.name, b.name, true));
  const cameras = suited(only ? picked : (listed.list ?? NONE));
  const field: (FieldSchema & { "x-conflicts"?: World["conflicts"] }) | undefined =
    schema.properties?.["analyticsKind"];
  const conflicts = field?.["x-conflicts"];
  // Мешает и детектор чужой камеры того же сервера, а сервер детектора — сервер его камеры
  const parents = [...detectors.values()].flatMap((d) =>
    rivals(conflicts, d.properties["analyticsKind"]).length && d.parentId && !known.has(d.parentId) ? d.parentId : [],
  );
  const near = useQuery({
    queryKey: ["units", "wizardNear", [...new Set(parents)].toSorted()],
    enabled: parents.length > 0,
    queryFn: () => unitsByIds([...new Set(parents)], idsMax),
    placeholderData: keepPreviousData,
  });
  const world = worldOf([...known.values(), ...(near.data ?? NONE)], [...detectors.values()], servers, conflicts);
  const choices = choicesOf(schema, suited(only ? picked : (listed.base ?? NONE)), label);
  const choice = choices.find((c) => c.key === draft.choice) ?? null;

  const why = (what: Choice, camera: Unit) => {
    const refusal = refusalOf(what, camera, world);
    if (!refusal) return "";
    return refusal.code === "clash"
      ? t("det.wz.no.clash", { name: clashName(refusal.unit) })
      : t(`det.wz.no.${refusal.code}`);
  };
  // Аналитику называем видом, шаблон камеры — именем детектора
  const clashName = ({ name, properties: { analyticsKind: code } }: Unit) =>
    typeof code === "string" ? label("analyticsKind", code) : name;
  const clash = (what: Choice, camera: Unit) => {
    const refusal = what.values["analyticsKind"] === undefined ? null : refusalOf(what, camera, world);
    if (refusal?.code !== "clash") return "";
    const codes = rivals(conflicts, what.values["analyticsKind"]);
    const near = world.byServer.get(camera.properties["serverId"]) ?? [];
    const n = near.filter(
      (d) => d.properties["enabled"] !== false && codes.includes(String(d.properties["analyticsKind"])),
    ).length;
    return t("det.wz.clash", { name: clashName(refusal.unit), n });
  };
  const fit: Unit[] = [];
  const skipped = new Map<string, number>();
  for (const camera of choice ? suited(picked) : []) {
    const reason = choice ? why(choice, camera) : "";
    if (reason) skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
    else fit.push(camera);
  }

  const parent = system.kinds.get(kind.createParents?.[0] ?? "");
  const eventsBy = (what: Choice) =>
    eventsOf(what.values, asEvents(schema)).map((e) => {
      const about = parent?.events?.find((x) => x.id === e.event);
      return { ...e, label: text(about?.label) || e.event, ends: about?.ends === true };
    });
  const events = choice ? eventsBy(choice) : [];
  return {
    ready:
      (only
        ? extra.isSuccess
        : listed.base !== undefined && (!lost.length || (extra.isSuccess && !extra.isPlaceholderData))) &&
      some.isSuccess &&
      own.every((o) => o.data),
    error: listed.error ?? some.error ?? extra.error ?? own.find((o) => o.error)?.error ?? null,
    kind,
    schema,
    cameras,
    more: listed.more,
    query,
    search: setQuery,
    names: {
      servers: new Map(servers.map((u) => [u.uid, u.name])),
      folders: new Map(folders.map((u) => [u.uid, u.name])),
    },
    choices,
    choice,
    world,
    why,
    clash,
    fit,
    skipped,
    events,
    eventsOf: eventsBy,
    toArchive: asFields(parent?.actions?.find((a) => a.id === "record")?.params).properties?.["archive"] !== undefined,
    withRules: system.can("createRule") && parent?.actions?.some((a) => a.id === "record" && a.ruleAction) === true,
    rules: system.can("putRule") ? (rules.data ?? []).filter((r) => suits(r, events)) : [],
  };
}
