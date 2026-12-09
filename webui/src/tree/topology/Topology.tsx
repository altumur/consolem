import { useQuery } from "@tanstack/react-query";
import { Fragment, useMemo } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { getRelay, listRelays } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitsQuery } from "../../core/units/lists";
import { unitQuery } from "../../core/units/queries";
import { isAllocated } from "../servers/useServerMove";
import { buildGraph, defaultLevel, type Graph, type GraphNode } from "./graph";
import { GraphView } from "./GraphView";

/** Выбранный уровень по uid карточки и раскрытые кластеры: схема одна на карточки домена и его серверов. */
const view = createStore<{ levels: Readonly<Record<string, number>>; open: ReadonlySet<string> }>(() => ({
  levels: {},
  open: new Set(),
}));
const LEVELS = [1, 2, 3];

/** Вкладка «Топология» домена и сервера. */
export function Topology({ unit }: { unit: Unit }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const place = useNav((s) => s.place);
  const { can } = useSystem();
  const isDomain = !unit.domainId;
  const domainId = unit.domainId ?? unit.uid;
  const alone = !isDomain && !isAllocated(unit);
  const domain = useQuery(unitQuery(domainId)).data;
  const all = useQuery(unitsQuery({ implements: "vms.server/1", domainId })).data;
  const relays = useQuery({
    queryKey: ["unit", domainId, "relays"],
    enabled: can("listRelays") && can("getRelay"),
    queryFn: async () => {
      const { items } = await listRelays(domainId);
      const read = await Promise.all(items.map((r) => getRelay(domainId, r.name)));
      return read.flatMap((r) => r.members.map((m): [string, string] => [m, r.name]));
    },
  }).data;
  const via = useMemo(() => new Map(relays), [relays]);
  const chosen = useStore(view, (s) => s.levels[unit.uid]);
  const open = useStore(view, (s) => s.open);
  const level = chosen ?? defaultLevel(isDomain ? null : unit.name, via);
  const graph = useMemo<Graph | null>(() => {
    if (alone)
      return {
        nodes: [{ id: unit.uid, kind: "server", name: unit.name, offline: unit.status?.link === "offline" }],
        edges: [],
      };
    if (!all || !domain) return null;
    return buildGraph({
      domain: { uid: domainId, name: domain.name, offline: domain.status?.link === "offline" },
      servers: all
        .filter(isAllocated)
        .map((s) => ({ uid: s.uid, name: s.name, offline: s.status?.link === "offline" })),
      via,
      level,
      open,
    });
  }, [alone, unit, all, domain, domainId, via, level, open]);
  if (!graph) return <p className="sub">{t("common.loading")}</p>;

  const pick = (node: GraphNode) => {
    if (node.kind === "cluster") {
      const next = new Set(open);
      if (!next.delete(node.id)) next.add(node.id);
      view.setState({ open: next });
      return;
    }
    view.setState((s) => ({ levels: { ...s.levels, [node.id]: level } }));
    go({ ...place, app: "hw", node: node.id, tab: "topo" }, { link: true });
  };
  const empty = alone ? t("topo.alone") : graph.nodes.length === 1 ? t("topo.empty") : null;
  return (
    <div className="g7-wrap">
      <div className="g7-hd">
        <span className="g7-info">{t("topo.sum", { nodes: graph.nodes.length, edges: graph.edges.length })}</span>
        {!alone && (
          <div className="g7-bar" role="group" aria-label={t("topo.level")}>
            <span className="g7-lab">{t("topo.level")}</span>
            {LEVELS.map((n) => (
              <button
                key={n}
                type="button"
                className={n === level ? "on" : undefined}
                aria-pressed={n === level}
                onClick={() => view.setState((s) => ({ levels: { ...s.levels, [unit.uid]: n } }))}
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </div>
      {empty && <div className="nt">{empty}</div>}
      <GraphView graph={graph} selected={unit.uid} onPick={pick} />
      <details className="g7-list">
        <summary>{t("topo.list")}</summary>
        {/* Между именами — пробел, как в старой */}
        <div>
          {graph.nodes.map((node, i) => (
            <Fragment key={node.id}>
              {i > 0 && " "}
              <button type="button" className="lk lk-act" onClick={() => pick(node)}>
                {node.name}
              </button>
            </Fragment>
          ))}
        </div>
      </details>
    </div>
  );
}
