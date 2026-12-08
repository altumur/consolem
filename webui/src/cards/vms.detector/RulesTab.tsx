import { useQuery } from "@tanstack/react-query";
import { listRules } from "../../core/api/gen/contract";
import type { Rule, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { asEvents, eventsOf, firesOn } from "../../form/detectors/events";
import { asFields } from "../../form/schema";

/** Правила, где есть этот детектор: названы он сам или событие его камеры, которое он создаёт. */
export function useDetectorRules(unit: Unit, camera: Unit | null): Rule[] {
  const { can, kinds } = useSystem();
  const { data } = useQuery({
    queryKey: ["rules", "detector"],
    enabled: can("listRules"),
    staleTime: 30_000,
    queryFn: async () => (await listRules()).items,
  });
  const events = eventsOf(unit.properties, asEvents(asFields(kinds.get(unit.kind)?.schema)));
  return (data ?? []).filter(
    (rule) =>
      JSON.stringify(rule).includes(unit.uid) ||
      (camera && rule.triggers.some((x) => events.some((e) => firesOn(x, e, camera.uid)))),
  );
}

export function RulesTab({ rules }: { rules: Rule[] }) {
  const t = useT();
  const go = useNav((s) => s.go);
  return (
    <section className="dw-sec dw-rules">
      {rules.length ? (
        <ul className="rl-uses">
          {rules.map(({ id, name, enabled }) => (
            <li key={id}>
              {name}
              {!enabled && <small> — {t("common.off")}</small>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="sub">{t("det.rules.none")}</p>
      )}
      <button type="button" className="lk" onClick={() => go({ app: "rules" }, { link: true })}>
        {t("cam.det.openRules")}
      </button>
    </section>
  );
}
