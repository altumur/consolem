import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef, useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { useNames } from "../RefField";
import { isCamera, lacksLogin } from "./device";
import type { Issue } from "./issues";
import { PlanBulk } from "./PlanBulk";
import { PlanRowView } from "./PlanRowView";
import { closeAdd, editAdd, useAdd, wizard, type PlanRow } from "./store";
import type { Facts } from "./useFacts";

interface Props {
  facts: Facts;
  issues: ReadonlyMap<string, readonly Issue[]>;
  busy: boolean;
}
type Line = { type: "group"; key: string; n: number } | { type: "row"; key: string; row: PlanRow };

/** Шаг «План»: что и на какой сервер добавить. */
export function PlanStep({ facts, issues, busy }: Props) {
  const t = useT();
  const system = useSystem();
  const { rows, links, added } = useAdd((s) => s);
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [bulk, setBulk] = useState(false);
  const servers = [...new Set(rows.map((r) => r.serverId))];
  const names = useNames(servers);
  const lines = servers.flatMap((key): Line[] => {
    const own = rows.filter((r) => r.serverId === key);
    return [{ type: "group", key, n: own.length }, ...own.map((row): Line => ({ type: "row", key: row.id, row }))];
  });
  const scroll = useRef<HTMLDivElement>(null);
  const list = useVirtualizer({
    count: lines.length,
    getScrollElement: () => scroll.current,
    estimateSize: (i) => (lines[i]?.type === "group" ? 28 : 66),
    getItemKey: (i) => lines[i]?.key ?? i,
    overscan: 6,
  });
  const items = list.getVirtualItems();
  const picked = rows.filter((r) => marked.has(r.id));
  const quick = [
    { key: "add.pick.noLogin", rows: rows.filter((r) => lacksLogin(system, r.device)) },
    { key: "add.pick.noArchive", rows: rows.filter((r) => isCamera(system, r.device.kind) && !r.device.archive) },
  ] as const;
  const motion = rows.filter((r) => r.device.archive && r.device.record === "motion").length;
  const clear = () => {
    const was = wizard.getState();
    editAdd({ rows: [], links: [] });
    setMarked(new Set());
    toast(t("add.cleared"), { label: t("add.restore"), run: () => editAdd({ rows: was.rows, links: was.links }) });
  };
  return (
    <aside className="plan-right wz-plan" aria-label={t("add.step.plan")} style={{ minHeight: 0 }}>
      <div className="plan-hd">
        <b>{t("add.planHead", { n: rows.length + links.length })}</b>
        <button type="button" className="lk" disabled={busy || !(rows.length + links.length)} onClick={clear}>
          {t("add.clear")}
        </button>
      </div>
      {motion > 0 && (
        <div className="plan-rec-sum">
          {t(system.feature("autoRules") ? "add.motionSum" : "add.motionSumNoRule", { n: motion })}
        </div>
      )}
      {rows.length > 1 && (
        <div className="plan-bulk-bar">
          <label className="plan-bulk-all">
            <input
              type="checkbox"
              className="plan-chk"
              checked={picked.length === rows.length}
              onChange={() => setMarked(new Set(picked.length === rows.length ? [] : rows.map((r) => r.id)))}
            />
            {t("add.markAll")}
          </label>
          <span className="plan-picks">
            <span className="sub">{t("add.pick")}</span>
            {quick.map(
              ({ key, rows: own }) =>
                own.length > 0 && (
                  <button
                    key={key}
                    type="button"
                    className="stchip"
                    onClick={() => setMarked(new Set(own.map((r) => r.id)))}
                  >
                    <span className="stchip-lab">{t(key)}</span>
                    <span className="stchip-cnt">{own.length}</span>
                  </button>
                ),
            )}
          </span>
          <span className="plan-bulk-go">
            <span className="sub">{t("add.marked", { n: picked.length })}</span>
            <Button small primary disabled={!picked.length || busy} aria-expanded={bulk} onClick={() => setBulk(!bulk)}>
              {t("add.bulk")}
            </Button>
          </span>
        </div>
      )}
      {bulk && picked.length > 0 && <PlanBulk rows={picked} facts={facts} onClose={() => setBulk(false)} />}
      <div className="plan-rows" ref={scroll} style={{ display: "block" }}>
        <AddedList />
        {links.map((l) => (
          <div key={l.uid + l.folder} className="plan-row">
            <div className="plan-row-hd plan-link">
              <Icon name="folder" />
              <span className="plan-row-main">
                <b>{l.name}</b>
                <span className="sub">{t("add.system.link")}</span>
              </span>
              <button
                type="button"
                className="plan-x"
                aria-label={t("add.remove")}
                onClick={() => editAdd({ links: links.filter((x) => x !== l) })}
              >
                <Icon name="x" />
              </button>
            </div>
          </div>
        ))}
        {!rows.length && !links.length && !added.length && <div className="plan-empty">{t("add.planEmpty")}</div>}
        <div style={{ height: list.getTotalSize() }}>
          <div style={{ transform: `translateY(${items[0]?.start ?? 0}px)` }}>
            {items.map(({ index, key }) => {
              const line = lines[index];
              if (!line) return null;
              return (
                <div key={key} data-index={index} ref={list.measureElement} style={{ paddingBlockEnd: 4 }}>
                  {line.type === "group" ? (
                    <div className="plan-grp">
                      {t("add.planServer", { name: names.get(line.key) ?? "—", n: line.n })}
                    </div>
                  ) : (
                    <PlanRowView
                      row={line.row}
                      issues={issues.get(line.row.id) ?? []}
                      marked={rows.length > 1 ? marked.has(line.row.id) : null}
                      open={open === line.row.id}
                      busy={busy}
                      onOpen={() => setOpen(open === line.row.id ? null : line.row.id)}
                      onMark={(on) =>
                        setMarked(
                          new Set([...[...marked].filter((id) => id !== line.row.id), ...(on ? [line.row.id] : [])]),
                        )
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}

function AddedList() {
  const t = useT();
  const added = useAdd((s) => s.added);
  const go = useNav((s) => s.go);
  const [all, setAll] = useState(false);
  if (!added.length) return null;
  return (
    <div className="plan-added">
      <div className="plan-sec">
        <b>{t("add.addedN", { n: added.length })}</b>
        <button type="button" className="lk" onClick={() => editAdd({ added: [] })}>
          {t("add.hide")}
        </button>
      </div>
      {(all ? added : added.slice(0, 20)).map(({ uid, name }) => (
        <div key={uid} className="plan-added-row">
          <span>{name}</span>
          <button
            type="button"
            className="lk"
            onClick={() => {
              closeAdd();
              go({ app: "hw", node: uid, tab: "gen" }, { link: true });
            }}
          >
            {t("add.go")}
          </button>
        </div>
      ))}
      {!all && added.length > 20 && (
        <button type="button" className="lk" onClick={() => setAll(true)}>
          {t("add.showRest", { n: added.length - 20 })}
        </button>
      )}
    </div>
  );
}
