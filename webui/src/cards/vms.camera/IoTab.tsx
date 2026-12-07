import { useId, useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { EditSections } from "../../form/EditSections";
import { Switch } from "../../form/Field";
import { asFields, isReadOnly, type FieldSchema } from "../../form/schema";
import { useSchemaSections } from "../../form/schemaSections";
import { selection } from "../../tree/selection";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { kindIcon } from "../../ui/kindIcon";
import { ModeLine } from "./ModeLine";
import { useCameraParts } from "./useChildren";

const ENABLED = ["properties", "enabled"];
type State = "ok" | "bad" | "off";

/** Вкладка «Периферия»: датчики, реле, звук, встроенное хранилище. */
export function IoTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const list = useCameraParts(unit.uid)?.periphery;
  const driver = useSchemaSections(unit, schema, "tab.camera.io");
  if (!list) return null;
  return (
    <>
      <ModeLine unit={unit} schema={schema} tab="io" />
      <EditSections
        unit={unit}
        page="camera.io"
        items={[
          {
            id: "list",
            title: t("cam.tab.io"),
            sum: String(list.length),
            mark: list.length > 0 && (
              <span className="sub" style={{ margin: 0 }}>
                {list.length}
              </span>
            ),
            body: list.length ? <Periphery list={list} /> : <p className="sub">{t("cam.io.empty")}</p>,
          },
          ...driver,
        ]}
      />
    </>
  );
}

interface Filter {
  kind?: string;
  state?: State;
}

function Periphery({ list }: { list: Unit[] }) {
  const t = useT();
  const text = useText();
  const { kinds, can } = useSystem();
  const drafts = useDrafts((s) => s.drafts);
  const [filter, setFilter] = useState<Filter>({});
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const isOn = (u: Unit) => shown(u, drafts[u.uid], ENABLED) !== false;
  const stateOf = (u: Unit): State => (!isOn(u) ? "off" : u.status?.link === "offline" ? "bad" : "ok");
  const fits = (u: Unit, f: Filter) => (!f.kind || u.kind === f.kind) && (!f.state || stateOf(u) === f.state);
  const visible = list.filter((u) => fits(u, filter));
  // Строку скрыл фильтр — действие её не коснётся
  const chosen = visible.filter((u) => picked.has(u.uid));
  const label = (kind: string) => text(kinds.get(kind)?.label) || kind;
  const canSwitch = (u: Unit) => {
    const field = asFields(kinds.get(u.kind)?.schema).properties?.["enabled"];
    if (!can("patchUnit") || !field || isReadOnly(field)) return false;
    return u.writable?.includes("enabled") ?? true;
  };
  const enable = (on: boolean) => chosen.filter(canSwitch).forEach((u) => editUnit(u, ENABLED, on));
  const toggle = (uid: string) =>
    setPicked((was) => {
      const next = new Set(was);
      if (!next.delete(uid)) next.add(uid);
      return next;
    });
  return (
    <>
      <FilterChips
        list={list}
        filter={filter}
        shown={visible.length}
        fits={fits}
        stateOf={stateOf}
        label={label}
        onChange={setFilter}
      />
      <div className="pf-bar">
        {chosen.length ? (
          <>
            <span className="sub">{t("cam.io.picked", { n: chosen.length })}</span>
            <Button small onClick={() => enable(true)}>
              {t("cam.io.enable")}
            </Button>
            <Button small onClick={() => enable(false)}>
              {t("cam.io.disable")}
            </Button>
            <Button small onClick={() => selection.setState({ ids: new Set(chosen.map((u) => u.uid)), anchor: null })}>
              {t("cam.io.inTree")}
            </Button>
            <button type="button" className="lk lk-act" onClick={() => setPicked(new Set())}>
              {t("cam.io.unpick")}
            </button>
          </>
        ) : (
          <span className="sub">{t("cam.io.check")}</span>
        )}
      </div>
      <table className="pf-tbl">
        <thead>
          <tr>
            <th className="pf-c">
              <input
                type="checkbox"
                aria-label={t("cam.io.pickAll")}
                checked={visible.length > 0 && chosen.length === visible.length}
                disabled={!visible.length}
                onChange={(e) => setPicked(new Set(e.target.checked ? visible.map((u) => u.uid) : []))}
              />
            </th>
            <th>{t("cam.io.name")}</th>
            <th>{t("cam.io.type")}</th>
            <th>{t("cam.io.state")}</th>
            <th className="pf-c">{t("cam.io.on")}</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((u) => (
            <PeripheryRow
              key={u.uid}
              unit={u}
              type={label(u.kind)}
              state={stateOf(u)}
              picked={picked.has(u.uid)}
              onPick={() => toggle(u.uid)}
              onSwitch={canSwitch(u) ? () => editUnit(u, ENABLED, !isOn(u)) : null}
            />
          ))}
        </tbody>
      </table>
      <p className="sub">{t("cam.io.note")}</p>
    </>
  );
}

interface RowProps {
  unit: Unit;
  type: string;
  state: State;
  picked: boolean;
  onPick: () => void;
  onSwitch: (() => void) | null;
}
function PeripheryRow({ unit, type, state, picked, onPick, onSwitch }: RowProps) {
  const t = useT();
  const id = useId();
  const { kinds } = useSystem();
  const go = useNav((s) => s.go);
  const icon = kindIcon(kinds.get(unit.kind)?.icon ?? unit.kind);
  return (
    <tr className={picked ? "pf-on" : undefined}>
      <td className="pf-c">
        <input type="checkbox" checked={picked} aria-label={unit.name} onChange={onPick} />
      </td>
      <td>
        <button
          type="button"
          className="pf-nm"
          onClick={() => go({ app: "hw", node: unit.uid, tab: "gen" }, { link: true })}
        >
          {icon && <Icon name={icon} />}
          <span id={id}>{unit.name}</span>
        </button>
      </td>
      <td className="sub">{type}</td>
      <td>
        <span className={`pf-st ${state}`}>{t(`cam.io.${state}`)}</span>
      </td>
      <td className="pf-c">{onSwitch && <Switch on={state !== "off"} labelId={id} onChange={onSwitch} />}</td>
    </tr>
  );
}

interface FilterProps {
  list: Unit[];
  filter: Filter;
  /** Сколько строк видно */
  shown: number;
  fits: (unit: Unit, filter: Filter) => boolean;
  stateOf: (unit: Unit) => State;
  label: (kind: string) => string;
  onChange: (filter: Filter) => void;
}
function FilterChips({ list, filter, shown: visible, fits, stateOf, label, onChange }: FilterProps) {
  const t = useT();
  const { kind, state } = filter;
  // Счётчик значения — при остальных выбранных
  const kinds = countBy(
    list.filter((u) => fits(u, { ...(state && { state }) })),
    (u) => u.kind,
  );
  const states = countBy(
    list.filter((u) => fits(u, { ...(kind && { kind }) })),
    stateOf,
  );
  const on = [kind && label(kind), state && t(`cam.io.${state}`)].filter(Boolean);
  if (kinds.length < 2 && states.length < 2 && !on.length) return null;
  return (
    <div className="bk-sum bk-scope pf-scope">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t("cam.io.show")}</span>
        <Chip text={t("cam.io.all")} n={list.length} on={!on.length} onPick={() => onChange({})} />
        <span className="sub bk-scope-or">{t("cam.io.narrow")}</span>
      </div>
      {(kinds.length > 1 || kind) && (
        <div className="bk-sum-row bk-facet">
          <span className="bk-facet-l">{t("cam.io.types")}</span>
          {kinds.map(([value, n]) => (
            <Chip
              key={value}
              text={label(value)}
              n={n}
              on={kind === value}
              onPick={() => onChange({ ...(state && { state }), ...(kind !== value && { kind: value }) })}
            />
          ))}
        </div>
      )}
      {(states.length > 1 || state) && (
        <div className="bk-sum-row bk-facet">
          <span className="bk-facet-l">{t("cam.io.states")}</span>
          {states.map(([value, n]) => (
            <Chip
              key={value}
              text={t(`cam.io.${value}`)}
              n={n}
              on={state === value}
              onPick={() => onChange({ ...(kind && { kind }), ...(state !== value && { state: value }) })}
            />
          ))}
        </div>
      )}
      {on.length > 0 && (
        <div className="bk-scope-sum on">
          {t("cam.io.shown", { n: visible, total: list.length, what: on.join(" · ") })}
        </div>
      )}
    </div>
  );
}

function Chip({ text, n, on, onPick }: { text: string; n: number; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className={on ? "stchip bk-chip on" : "stchip bk-chip"} aria-pressed={on} onClick={onPick}>
      <span className="stchip-lab">{text}</span>
      <span className="stchip-cnt">{n}</span>
    </button>
  );
}

function countBy<T extends string>(list: Unit[], of: (unit: Unit) => T): [T, number][] {
  const counts = new Map<T, number>();
  for (const u of list) counts.set(of(u), (counts.get(of(u)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
