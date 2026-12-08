import { useVirtualizer } from "@tanstack/react-virtual";
import { useDeferredValue, useRef, useState } from "react";
import type { DiscoveryCandidate, DiscoveryCandidateCategory } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { matches as hasWords } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { fromCandidate, isCamera, newDevice, type Device } from "./device";
import { FoundCard } from "./FoundCard";
import { FoundFilter, NO_FILTER, passes, type FoundFilterState } from "./FoundFilter";
import { SearchState } from "./SearchState";
import { editAdd, useAdd, wizard } from "./store";
import { TabFoot } from "./TabFoot";
import { useDiscovery } from "./useDiscovery";
import type { Facts } from "./useFacts";
import { usePush } from "./usePush";
import { useView, ViewMenu } from "./ViewMenu";

const CATEGORIES: readonly DiscoveryCandidateCategory[] = ["ip", "acfa", "textEvent"];

/** Вкладка «В сети»: что нашёл поиск. */
export function FoundTab({ facts }: { facts: Facts }) {
  const t = useT();
  const start = useAdd((s) => s.server);
  const [server, setServer] = useState(start);
  const [category, setCategory] = useState<DiscoveryCandidateCategory>("ip");
  const search = useDiscovery(facts.domainId, { ...(server && { serverId: server }), category });
  const { rows, deviceOf, serverOf, put, isFree } = useFound(facts, search.data?.candidates ?? [], server);
  const marked = useAdd((s) => s.marked);
  const [typed, setTyped] = useState("");
  const query = useDeferredValue(typed);
  const [filter, setFilter] = useState<FoundFilterState>(NO_FILTER);
  const [filtering, setFiltering] = useState(false);
  const [only, setOnly] = useState(false);
  const [view, setView] = useView();

  const worded = rows.filter((c) =>
    hasWords(query, c.ip, c.vendor, c.model, c.name, c.mac, c.mac.replace(/[^a-f0-9]/gi, "")),
  );
  const shown = worded.filter((c) => passes(filter, c) && (!only || !marked.size || marked.has(c.id)));
  const free = shown.filter(isFree);
  const picked = free.filter((c) => marked.has(c.id));
  const all = free.length > 0 && picked.length === free.length;
  const mark = (ids: readonly string[], on: boolean) =>
    editAdd({ marked: new Set([...[...marked].filter((id) => !ids.includes(id)), ...(on ? ids : [])]) });

  const scroll = useRef<HTMLDivElement>(null);
  const list = useVirtualizer({
    count: shown.length,
    getScrollElement: () => scroll.current,
    estimateSize: () => 108,
    getItemKey: (i) => shown[i]?.id ?? i,
    overscan: 4,
  });
  const items = list.getVirtualItems();
  return (
    <>
      <div className="plan-left-body">
        <div className="dev-wrap">
          <div className="dev-search-head">
            <div className="dev-toolbar">
              <div className="dev-where">
                <label className="dev-where-f">
                  <span>{t("add.where.server")}</span>
                  <select value={server} onChange={(e) => setServer(e.target.value)}>
                    <option value="">{t("add.where.all")}</option>
                    {facts.servers.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="dev-where-f">
                  <span>{t("add.where.category")}</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(CATEGORIES.find((c) => c === e.target.value) ?? "ip")}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(`add.category.${c}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="sub dev-where-hint">{t(server ? "add.where.one" : "add.where.each")}</span>
              </div>
              <div className="dev-toolbar-row">
                <input
                  type="checkbox"
                  aria-label={t("add.markAll")}
                  checked={all}
                  disabled={!free.length}
                  onChange={() =>
                    mark(
                      free.map((c) => c.id),
                      !all,
                    )
                  }
                />
                <span />
                <SearchBox value={typed} placeholder={t("add.findFound")} onChange={setTyped} />
                <div className="dev-toolbar-actions">
                  {marked.size > 0 && (
                    <button type="button" className="ch-act" aria-pressed={only} onClick={() => setOnly(!only)}>
                      {t(only ? "add.showAll" : "add.showMarked", { n: marked.size })}
                    </button>
                  )}
                  <button
                    type="button"
                    className={filtering || filter !== NO_FILTER ? "ch-act on" : "ch-act"}
                    aria-expanded={filtering}
                    onClick={() => setFiltering(!filtering)}
                  >
                    <Icon name="list" />
                    {t("add.filter")}
                  </button>
                  <button type="button" className="ch-act" onClick={search.busy ? search.stop : search.start}>
                    <Icon name={search.busy ? "x" : "refresh-cw"} />
                    {t(search.busy ? "add.stop" : "add.refresh")}
                  </button>
                  <ViewMenu view={view} onChange={setView} />
                </div>
              </div>
              {filtering && <FoundFilter filter={filter} items={worded} shown={shown.length} onChange={setFilter} />}
              <SearchState search={search} n={rows.length} />
            </div>
          </div>
          <div className="dev-list-area">
            <div className="dev-results-scroll" ref={scroll}>
              <div className="dev-results" style={{ height: list.getTotalSize(), display: "block" }}>
                <div style={{ transform: `translateY(${items[0]?.start ?? 0}px)` }}>
                  {items.map(({ index, key }) => {
                    const c = shown[index];
                    return (
                      c && (
                        <div key={key} data-index={index} ref={list.measureElement} style={{ paddingBlockEnd: 5 }}>
                          <FoundCard
                            candidate={c}
                            device={deviceOf(c)}
                            facts={facts}
                            serverId={serverOf(c)}
                            view={view}
                            marked={marked.has(c.id)}
                            onMark={(on) => mark([c.id], on)}
                            onChange={(d) => editCandidate(c.id, d)}
                            onPut={() => put([c])}
                          />
                        </div>
                      )
                    );
                  })}
                </div>
              </div>
              {!shown.length && (
                <div className="dev-empty">
                  {t(search.busy ? "add.searching" : rows.length ? "add.filteredOut" : "add.nothingFound")}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <TabFoot domainId={facts.domainId}>
        <Button primary disabled={!picked.length} onClick={() => put(picked)}>
          {t("add.toPlanN", { n: picked.length })}
        </Button>
      </TabFoot>
    </>
  );
}

const editCandidate = (id: string, device: Device) =>
  wizard.setState(({ edits }) => ({ edits: { ...edits, [id]: device } }));

/** Найденное как будущие устройства. */
function useFound(facts: Facts, rows: readonly DiscoveryCandidate[], searched: string) {
  const system = useSystem();
  const push = usePush();
  const { edits, rows: plan, done, folder, config, send, marked } = useAdd((s) => s);
  const planned = new Set(plan.map((r) => r.candidateId));
  const known = new Set(facts.servers.map((s) => s.uid));
  // Найденное встаёт на сервер, который его видит
  const serverOf = (c: DiscoveryCandidate) =>
    searched || (c.serverId && known.has(c.serverId) ? c.serverId : facts.firstServer);
  const deviceOf = (c: DiscoveryCandidate): Device => {
    const own = edits[c.id];
    const archive = isCamera(system, c.type) ? (facts.archives(serverOf(c))[0]?.uid ?? "") : "";
    return newDevice({ ...fromCandidate(c), folder, archive, record: archive ? "motion" : "none", ...own });
  };
  const isFree = (c: DiscoveryCandidate) => c.support !== "bad" && !planned.has(c.id) && done[c.id] === undefined;
  const put = (list: readonly DiscoveryCandidate[]) => {
    push(
      list.map((c) => ({
        source: "net",
        device: { ...deviceOf(c), config: config === "template" ? "current" : config, send },
        serverId: serverOf(c),
        domainId: facts.domainId,
        candidateId: c.id,
      })),
    );
    editAdd({ marked: new Set([...marked].filter((id) => !list.some((c) => c.id === id))) });
  };
  return { rows, deviceOf, serverOf, put, isFree };
}
