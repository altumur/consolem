import { compareText } from "../../core/i18n/compare";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { putRule } from "../../core/api/gen/contract";
import type { Rule, RuleTrigger, Unit } from "../../core/api/gen/contract.schemas";
import { ifMatch } from "../../core/api/request";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useWord } from "../../core/i18n/useWord";
import { useText } from "../../core/i18n/useText";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { rulesQuery, undoNote } from "../../core/rules";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { toast } from "../../ui/toasts";
import { asEvents, isDetectorEvent, type DetectorEvent } from "../detectors/events";
import { writeOf } from "../detectors/wizard/rules";
import { asFields } from "../schema";
import { reaches, type Places } from "../storage/rules";

interface Props {
  unit: Unit;
  rules: Rule[];
  places: Places;
  onCreate: () => void;
  onClose: () => void;
  /** Открыто с детектора: подходят только правила с его событием */
  events?: readonly DetectorEvent[] | undefined;
}
/** «Добавить камеру к правилу»: камера встаёт в событие детектора. */
export function AddToRule({ unit, rules, places, onCreate, onClose, events }: Props) {
  const t = useT();
  const text = useText();
  const word = useWord();
  const { kinds } = useSystem();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const add = useAdd(unit);
  const isEvent = useIsDetectorEvent();
  const list = rules
    .flatMap((rule) => {
      // Событие одного детектора другой камере не подходит
      const own = (x: RuleTrigger) =>
        !events ||
        events.some((e) => e.event === x.event && Object.entries(e.match).every(([key, v]) => x.match[key] === v));
      const index = rule.triggers.findIndex((x) => isEvent(x.event) && !("detector" in x.match) && own(x));
      const trigger = rule.triggers[index];
      if (rule.start !== "event" || !trigger || !matches(query, rule.name)) return [];
      const event = kinds.get(unit.kind)?.events?.find((e) => e.id === trigger.event);
      const label = word(`cam.rules.ev.${trigger.event}`, text(event?.label) || trigger.event);
      return [{ rule, index, label, has: reaches(trigger.target, unit.uid, places) }];
    })
    .sort((a, b) => Number(a.has) - Number(b.has) || compareText(a.rule.name, b.rule.name));
  const hit = list.find((x) => x.rule.id === picked && !x.has);
  return (
    <Dialog
      title={t("cam.rules.addTitle")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button onClick={onCreate}>{t("cam.rules.createNew")}</Button>
          <span className="tfoot-gap" />
          <Button
            primary
            disabled={!hit}
            onClick={() => {
              if (!hit) return;
              void add(hit.rule, hit.index);
              onClose();
            }}
          >
            {t("cam.rules.addDo")}
          </Button>
        </>
      }
    >
      <p className="sub" style={{ margin: "0 0 8px" }}>
        {t("cam.rules.addText", { name: unit.name })}
      </p>
      <SearchBox placeholder={t("cam.rules.search")} value={query} onChange={setQuery} />
      <div className="ra-list">
        {list.map(({ rule, label, has }) => (
          <label
            key={rule.id}
            className={["rl-opt", has && "ra-off", rule.id === picked && "on"].filter(Boolean).join(" ")}
          >
            <input
              type="radio"
              name="rule"
              disabled={has}
              checked={rule.id === picked}
              onChange={() => setPicked(rule.id)}
            />
            <span>
              {rule.name}
              <small>{has ? `${label} · ${t("cam.rules.has")}` : label}</small>
            </span>
          </label>
        ))}
        {!list.length && <p className="sub">{t(query ? "common.nothing" : "cam.rules.noFit")}</p>}
      </div>
    </Dialog>
  );
}

function useIsDetectorEvent() {
  const system = useSystem();
  const schemas = [...system.kinds.values()].filter((k) => isOf(system, k.kind, "vms.detector/1"));
  return (event: string) => schemas.some((k) => isDetectorEvent(event, asEvents(asFields(k.schema))));
}

/** Новая версия правила с камерой; её можно отменить. */
function useAdd(unit: Unit) {
  const t = useT();
  const problemText = useProblemText();
  const client = useQueryClient();
  const put = async (rule: Rule, next: Rule, done: (saved: Rule) => void, undo = false) => {
    try {
      const note = undo && { historyNote: await undoNote(rule.id) };
      done(await putRule(rule.id, { ...writeOf(next), ...note }, ifMatch(rule.version)));
    } catch (e) {
      toast(problemText(e));
    } finally {
      void client.invalidateQueries({ queryKey: rulesQuery.queryKey });
    }
  };
  return (rule: Rule, index: number) => {
    const triggers = rule.triggers.map((x, i) => {
      if (i !== index) return x;
      const was = x.target ?? { include: [], exclude: [], gone: [], fromEvent: false };
      const exclude = was.exclude.filter((uid) => uid !== unit.uid);
      return { ...x, target: { ...was, exclude, fromEvent: false, include: [...was.include, { uid: unit.uid }] } };
    });
    return put(rule, { ...rule, triggers }, (saved) => {
      toast(t("cam.rules.added", { name: unit.name, rule: rule.name }), {
        label: t("common.undo"),
        run: () => void put(saved, rule, () => toast(t("opt.undone")), true),
      });
    });
  };
}
