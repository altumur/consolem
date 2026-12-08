import { useQuery } from "@tanstack/react-query";
import { listUnits } from "../../core/api/gen/contract";
import type { Rule, RuleTrigger, Unit } from "../../core/api/gen/contract.schemas";
import { useDeletions } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNow } from "../../core/now";
import { findings, type Plant } from "./audit";
import { allSteps, isUnitStep, type UnitStep } from "./model";
import { useLists } from "./queries";
import { useIssues } from "./ruleIssue";
import { fired, useFires } from "./useFires";
import { useView } from "./view";
import { useRuleWords, type RuleWords } from "./words";

/** Устройства и все, под кем они стоят. */
async function readPlant(ids: readonly string[], idsMax: number): Promise<ReadonlyMap<string, Unit>> {
  const out = new Map<string, Unit>();
  const asked = new Set<string>();
  for (let next = ids; next.length;) {
    for (const id of next) asked.add(id);
    const read: Unit[] = [];
    for (let i = 0; i < next.length; i += idsMax)
      read.push(...(await listUnits({ ids: next.slice(i, i + idsMax).join(), limit: idsMax })).items);
    for (const u of read) out.set(u.uid, u);
    next = [...new Set(read.flatMap((u) => u.parentId ?? []))].filter((id) => !asked.has(id));
  }
  return out;
}
const NONE: ReadonlyMap<string, Unit> = new Map();

/** Устройства события: области раскрыты. */
export const triggerDevices = (words: RuleWords, x: RuleTrigger): string[] =>
  x.target ? words.devices(x.target, words.eventKinds(x)).map((u) => u.uid) : [];
const stepDevices = (words: RuleWords, s: UnitStep): string[] =>
  s.target ? words.devices(s.target, words.actionKinds(s.action)).map((u) => u.uid) : [];

/** Проверка правил: замечания и как их назвать. */
export function useAudit() {
  const t = useT();
  const { limits, kinds } = useSystem();
  const { rules: all } = useLists();
  const deletions = useDeletions();
  const rules = all.filter((r) => !deletions.some((p) => p.ids.includes(r.id)));
  const now = useNow(30_000);
  const fires = useFires(all.map((r) => r.id));
  const kept = useView((s) => s.kept?.content);
  const words = useRuleWords(kept ? [...all, kept] : all);
  const issues = useIssues(words, all);
  // Что проверяют действия и события: остальное читать незачем
  const steps = all.flatMap((r) => allSteps(r.steps).filter(isUnitStep));
  const inputs = all.flatMap((r) => r.triggers.filter((x) => x.event === "io.input"));
  const ids = [
    ...new Set([...steps.flatMap((s) => stepDevices(words, s)), ...inputs.flatMap((x) => triggerDevices(words, x))]),
  ].sort();
  const { data: units = NONE } = useQuery({
    queryKey: ["units", "ruleAudit", ids],
    enabled: ids.length > 0,
    staleTime: 60_000,
    placeholderData: (was) => was,
    queryFn: () => readPlant(ids, limits.idsMax),
  });
  /** Объект и его предки снизу вверх */
  const chain = (uid: string): Unit[] => {
    const out: Unit[] = [];
    for (let u = units.get(uid); u && !out.includes(u); u = units.get(u.parentId ?? "")) out.push(u);
    return out;
  };
  const isCamera = (u: Unit) => !!kinds.get(u.kind)?.implements?.includes("vms.camera/1");
  const isPlace = (u: Unit) =>
    !!kinds.get(u.kind)?.implements?.some((p) => ["vms.server/1", "core.domain/1", "core.folder/1"].includes(p));
  const plant: Plant = {
    issues,
    ofStep: (s) => stepDevices(words, s),
    ofTrigger: (x) => triggerDevices(words, x),
    name: (uid) => units.get(uid)?.name ?? words.unit(uid),
    host: (uid) => {
      const up = chain(uid)
        .slice(1)
        .filter((u) => !isPlace(u));
      return (up.find(isCamera) ?? up.at(-1))?.uid ?? uid;
    },
    down: (uid, off) => {
      const up = chain(uid);
      const lost = up.find((u) => u.status?.link === "offline");
      if (lost) return { why: "offline", text: t("rules.find.offline", { name: lost.name }) };
      const u = up[0];
      if (!u || off) return null;
      const by = u.properties["disabledByRuleId"];
      if (typeof by === "string" && by)
        return { why: "ruleOff", text: t("rules.find.ruleOff", { name: u.name, rule: ruleName(all, by) }) };
      return u.properties["enabled"] === false ? { why: "off", text: t("rules.find.off", { name: u.name }) } : null;
    },
    step: (s) => words.stepBare(s),
  };
  return { total: all.length, found: findings(rules, (id) => fired(fires, id), now, plant) };
}
const ruleName = (rules: readonly Rule[], id: string) => rules.find((r) => r.id === id)?.name ?? "";
