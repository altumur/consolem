import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { useWord } from "../../../core/i18n/useWord";
import type { RuleTarget } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { Icon } from "../../../ui/Icon";
import { isEmptyTarget, NO_TARGET } from "../model";
import { Segment } from "../parts";
import { useUnitsOf } from "../useUnitsOf";
import { type RuleWords } from "../words";

// Область → профиль её объектов
const AREA_PROFILE: Record<string, string> = {
  folder: "core.folder/1",
  server: "vms.server/1",
  domain: "core.domain/1",
};
interface Props {
  target: RuleTarget | null;
  kinds: readonly string[] | null;
  words: RuleWords;
  fromEvent: boolean;
  onChange: (target: RuleTarget | null) => void;
  onClose: () => void;
}
/** Окно выбора: отдельные объекты, области целиком, исключения из них. */
export function TargetDialog({ target, kinds, words, fromEvent, onChange, onClose }: Props) {
  const t = useT();
  const text = useText();
  const word = useWord();
  const system = useSystem();
  const declared = useQuery(referenceQuery).data?.ruleTargets;
  const areas = (declared?.areas ?? []).filter((a) => AREA_PROFILE[a]);
  const [value, setValue] = useState<RuleTarget>(target ?? NO_TARGET);
  const [names, setNames] = useState<ReadonlyMap<string, string>>(new Map());
  const [from, setFrom] = useState("unit");
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const profile = AREA_PROFILE[from];
  const { units: found, more } = useUnitsOf({ ...(profile ? { implements: [profile] } : { kinds }), q: query });
  const hasArea = value.include.some((i) => i.area);
  const name = (uid: string) => names.get(uid) ?? words.unit(uid);

  const sameItem = (uid: string) => (i: RuleTarget["include"][number]) =>
    i.uid === uid && (i.area ?? "unit") === (from === "except" ? "unit" : from);
  const isOn = (uid: string) => (from === "except" ? value.exclude.includes(uid) : value.include.some(sameItem(uid)));
  const toggle = (uid: string, label: string) => {
    setNames((was) => new Map(was).set(uid, label));
    setValue((v) => {
      if (from === "except")
        return { ...v, exclude: isOn(uid) ? v.exclude.filter((x) => x !== uid) : [...v.exclude, uid] };
      const include = isOn(uid)
        ? v.include.filter((i) => !sameItem(uid)(i))
        : [...v.include, from === "unit" ? { uid } : { area: from, uid }];
      // Исключают только из областей
      return { ...v, include, fromEvent: false, exclude: include.some((i) => i.area) ? v.exclude : [] };
    });
  };
  const drop = (change: (v: RuleTarget) => Partial<RuleTarget>) => setValue((v) => ({ ...v, ...change(v) }));
  const chosen = [
    ...value.include.map((i) => ({
      id: `${i.area ?? ""}${i.uid}`,
      label: i.area ? word(`rules.area.${i.area}`, name(i.uid), { name: name(i.uid) }) : name(i.uid),
      remove: () => drop((v) => ({ include: v.include.filter((x) => x !== i) })),
    })),
    ...value.exclude.map((uid) => ({
      id: `-${uid}`,
      label: t("rules.target.exceptOne", { name: name(uid) }),
      remove: () => drop((v) => ({ exclude: v.exclude.filter((x) => x !== uid) })),
    })),
    ...value.gone.map((x) => ({
      id: `gone${x}`,
      label: t("rules.target.gone", { name: x }),
      remove: () => drop((v) => ({ gone: v.gone.filter((g) => g !== x) })),
    })),
  ];
  return (
    <Dialog
      wide
      title={t("rules.target.title")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            primary
            onClick={() => {
              onChange(isEmptyTarget(value) ? null : value);
              onClose();
            }}
          >
            {t("rules.target.choose")}
          </Button>
        </>
      }
    >
      {fromEvent && declared?.fromEvent && (
        <label className="rl-flag">
          <input
            type="checkbox"
            checked={value.fromEvent}
            onChange={() => setValue(value.fromEvent ? NO_TARGET : { ...NO_TARGET, fromEvent: true })}
          />{" "}
          {t("rules.target.fromEvent")}
        </label>
      )}
      <ul className="rl-complist" aria-label={t("rules.target.chosen")}>
        {chosen.map((c) => (
          <li className="rl-comp" key={c.id}>
            <span>{c.label}</span>
            <button
              type="button"
              className="lk"
              aria-label={t("rules.target.remove", { name: c.label })}
              onClick={c.remove}
            >
              <Icon name="x" />
            </button>
          </li>
        ))}
        {!chosen.length && <li className="sub">{words.target(value)}</li>}
      </ul>
      {areas.length > 0 && (
        <Segment
          label={t("rules.target.from")}
          value={from}
          options={[
            { id: "unit", label: t("rules.target.units") },
            ...areas.map((a) => ({ id: a, label: word(`rules.areas.${a}`, a) })),
            ...(hasArea ? [{ id: "except", label: t("rules.target.exclude") }] : []),
          ]}
          onChange={(x) => {
            setFrom(x);
            setQ("");
          }}
        />
      )}
      <input
        type="text"
        className="rl-pq"
        style={{ marginBlockStart: 8 }}
        placeholder={t("ui.searchInList")}
        aria-label={t("ui.searchInList")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="rl-pl">
        {found.map((u) => (
          <label className="rl-comp" key={u.uid}>
            <input type="checkbox" checked={isOn(u.uid)} onChange={() => toggle(u.uid, u.name)} />
            <span>{u.name}</span>
            <small>{text(system.kinds.get(u.kind)?.label)}</small>
          </label>
        ))}
        {!found.length && <p className="sub">{t("common.nothing")}</p>}
        {more && <p className="sub">{t("list.notAll")}</p>}
      </div>
    </Dialog>
  );
}
