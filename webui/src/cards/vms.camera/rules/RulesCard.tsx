import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNav } from "../../../core/nav/nav";
import { pagePlace } from "../../../core/nav/rulesPage";
import { rulesQuery } from "../../../core/rules";
import { Button } from "../../../ui/Button";
import { Card } from "../../../ui/Card";
import { Icon } from "../../../ui/Icon";
import { AddToRule } from "./AddToRule";
import { ruleState } from "./ruleState";
import { usePlaces } from "../../../form/storage/useRulesOf";
import { usesOf, type Use } from "./uses";

const ICONS = { on: "circle-play", logOnly: "eye", off: "circle-pause", error: "triangle-alert" } as const;

/** «Правила автоматизации»: где участвует камера. Без них о правиле узнают, только когда оно сработает. */
export function RulesCard({ unit }: { unit: Unit }) {
  const t = useT();
  const { can, kinds, apps } = useSystem();
  const go = useNav((s) => s.go);
  const [adding, setAdding] = useState(false);
  const { data } = useQuery({ ...rulesQuery, enabled: can("listRules") });
  const places = usePlaces(unit);
  const words = useUseText(unit);
  const kind = kinds.get(unit.kind);
  if (!data || !kind || !apps.some((a) => a.id === "rules")) return null;
  const list = data
    .map((rule) => ({ rule, uses: usesOf(rule, kind, unit.uid, places) }))
    .filter(({ uses }) => uses.length > 0);
  const create = () => go(pagePlace({ type: "new", start: "event", from: "motion", unit: unit.uid }), { link: true });
  return (
    <Card title={t("cam.rules", { n: list.length })}>
      {list.length ? (
        <ul className="rl-uses">
          {list.map(({ rule, uses }) => {
            const state = ruleState(rule);
            return (
              <li key={rule.id}>
                <span className="rl-ic" role="img" aria-label={t(`rec.rules.${state}`)} title={t(`rec.rules.${state}`)}>
                  <Icon name={ICONS[state]} size={18} />
                </span>{" "}
                <button
                  type="button"
                  className="lk"
                  onClick={() => go(pagePlace({ type: "rule", id: rule.id }), { link: true })}
                >
                  {rule.name}
                </button>{" "}
                — <small>{uses.map(words).join("; ")}</small>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sub">{t("det.rules.none")}</p>
      )}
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
      {adding && (
        <AddToRule unit={unit} rules={data} places={places} onCreate={create} onClose={() => setAdding(false)} />
      )}
    </Card>
  );
}

/** Участие камеры словами: «событие «Движение»». */
function useUseText(unit: Unit) {
  const t = useT();
  const text = useText();
  const kind = useSystem().kinds.get(unit.kind);
  return ({ what, code }: Use) => {
    const list = what === "event" || what === "wait" ? kind?.events : kind?.actions;
    const name = text(list?.find((x) => x.id === code)?.label) || code;
    return t(`cam.rules.${what}`, { name });
  };
}
