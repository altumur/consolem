import { useId, useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { EditSections } from "../../form/EditSections";
import { canSwitch, ENABLED, isOn as isUnitOn } from "../../form/enabled";
import { Facets, fits, type Facet, type Filter } from "../../form/Facets";
import { Switch } from "../../form/Field";
import type { FieldSchema } from "../../form/schema";
import { useSchemaSections } from "../../form/schemaSections";
import { useMark } from "../../tree/selection";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { kindIcon } from "../../ui/kindIcon";
import { ModeLine } from "./ModeLine";
import { useCameraParts } from "./useChildren";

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

function Periphery({ list }: { list: Unit[] }) {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const drafts = useDrafts((s) => s.drafts);
  const [filter, setFilter] = useState<Filter>({});
  const mark = useMark();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const isOn = (u: Unit) => isUnitOn(u, drafts[u.uid]);
  const stateOf = (u: Unit): State => (!isOn(u) ? "off" : u.status?.link === "offline" ? "bad" : "ok");
  const label = (kind: string) => text(system.kinds.get(kind)?.label) || kind;
  const facets: Facet[] = [
    { id: "kind", label: t("cam.io.types"), of: (u) => u.kind, text: label },
    { id: "state", label: t("cam.io.states"), of: stateOf, text: (v) => t(`cam.io.${v as State}`) },
  ];
  const visible = list.filter((u) => fits(u, facets, filter));
  // Строку скрыл фильтр — действие её не коснётся
  const chosen = visible.filter((u) => picked.has(u.uid));
  const enable = (on: boolean) => chosen.filter((u) => canSwitch(system, u)).forEach((u) => editUnit(u, ENABLED, on));
  const toggle = (uid: string) =>
    setPicked((was) => {
      const next = new Set(was);
      if (!next.delete(uid)) next.add(uid);
      return next;
    });
  return (
    <>
      <Facets list={list} facets={facets} filter={filter} onChange={setFilter} />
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
            <Button
              small
              onClick={() =>
                mark(
                  chosen.map((u) => u.uid),
                  true,
                  { fresh: true },
                )
              }
            >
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
              onSwitch={canSwitch(system, u) ? () => editUnit(u, ENABLED, !isOn(u)) : null}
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
