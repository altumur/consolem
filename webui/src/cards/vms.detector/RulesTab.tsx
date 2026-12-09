import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Rule, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { askNewRule } from "../../core/nav/newRule";
import { pagePlace } from "../../core/nav/rulesPage";
import { rulesQuery } from "../../core/rules";
import { asEvents, eventsOf } from "../../form/detectors/events";
import { AddToRule } from "../../form/rules/AddToRule";
import { ruleState } from "../../form/rules/ruleState";
import { usesOf, type Use } from "../../form/rules/uses";
import { useUseText } from "../../form/rules/useUseText";
import { asFields } from "../../form/schema";
import { usePlaces } from "../../form/storage/useRulesOf";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Icon } from "../../ui/Icon";

const ICONS = { on: "circle-play", logOnly: "eye", off: "circle-pause", error: "triangle-alert" } as const;
export interface RuleUse {
  rule: Rule;
  uses: Use[];
}

/** Правила, где есть этот детектор или его камера. */
export function useDetectorRules(unit: Unit, camera: Unit | null): RuleUse[] {
  const { can, kinds } = useSystem();
  const { data } = useQuery({ ...rulesQuery, enabled: can("listRules") });
  const at = usePlaces(camera ?? unit);
  const own = usePlaces(unit);
  return (data ?? [])
    .map((rule) => ({
      rule,
      uses: [unit, ...(camera ? [camera] : [])].flatMap((u) => {
        const kind = kinds.get(u.kind);
        return kind ? usesOf(rule, kind, u.uid, u === unit ? own : at) : [];
      }),
    }))
    .filter(({ uses }) => uses.length > 0);
}

interface Props {
  unit: Unit;
  camera: Unit | null;
  list: readonly RuleUse[];
}
export function RulesTab({ unit, camera, list }: Props) {
  const t = useT();
  const { can, kinds } = useSystem();
  const go = useNav((s) => s.go);
  const [adding, setAdding] = useState(false);
  const { data: rules } = useQuery({ ...rulesQuery, enabled: can("listRules") });
  const places = usePlaces(camera ?? unit);
  const words = useUseText(
    camera ?? unit,
    list.map(({ rule }) => rule),
  );
  // Событие этого детектора: с ним старая начинает правило и ищет, к какому добавить камеру
  const events = eventsOf(unit.properties, asEvents(asFields(kinds.get(unit.kind)?.schema)));
  const [own] = events;
  const create = () =>
    askNewRule({
      start: "event",
      from: own?.event ?? "motion",
      ...(own && Object.keys(own.match).length > 0 && { match: own.match }),
      unit: (camera ?? unit).uid,
    });
  return (
    <section className="dw-sec dw-rules">
      <Card title={t("cam.rules", { n: list.length })}>
        {list.length ? (
          <ul className="rl-uses">
            {list.map(({ rule, uses }) => {
              const state = ruleState(rule);
              const hint = t(`rec.rules.${state}`);
              return (
                <li key={rule.id}>
                  <span className="rl-ic" role="img" aria-label={hint} title={hint}>
                    <Icon name={ICONS[state]} />
                  </span>{" "}
                  <button
                    type="button"
                    className="lk"
                    onClick={() => go(pagePlace({ type: "rule", id: rule.id }), { link: true })}
                  >
                    {rule.name}
                  </button>{" "}
                  — <small>{[...new Set(uses.map((u) => words(u, rule)))].join("; ")}</small>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="sub">{t("det.rules.none")}</p>
        )}
        {camera ? (
          <div className="ra-acts">
            {can("createRule") && (
              <Button small onClick={create}>
                <Icon name="plus" />
                {t("cam.rules.create")}
              </Button>
            )}
            {can("putRule") && (
              <Button small onClick={() => setAdding(true)}>
                {t("cam.rules.add")}
              </Button>
            )}
          </div>
        ) : (
          !list.length &&
          can("createRule") && (
            <button type="button" className="lk lk-act" onClick={create}>
              {t("cam.rules.byEvent")}
            </button>
          )
        )}
        {adding && camera && (
          <AddToRule
            unit={camera}
            rules={rules ?? []}
            places={places}
            events={events}
            onCreate={create}
            onClose={() => setAdding(false)}
          />
        )}
      </Card>
    </section>
  );
}
