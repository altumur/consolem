import { useInfiniteQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { listUnits } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { kindsOfView } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { SearchBox } from "../../ui/SearchBox";
import { editAdd, useAdd } from "./store";

const CHIPS = ["free", "other", "all"] as const;
type Chip = (typeof CHIPS)[number];

/** Вкладка «Уже в системе»: заведённое раньше кладут в папку. */
export function SystemTab({ domainId, folder }: { domainId: string; folder: string }) {
  const t = useT();
  const system = useSystem();
  const links = useAdd((s) => s.links);
  const [typed, setTyped] = useState("");
  const [chip, setChip] = useState<Chip>("all");
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const q = useDeferredValue(typed.trim());
  const read = useInfiniteQuery({
    queryKey: ["add", "system", domainId, q],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam: cursor }) =>
      listUnits({
        domainId,
        kind: kindsOfView(system, "cam"),
        limit: 100,
        ...(q && { q }),
        ...(cursor && { cursor }),
      }),
    getNextPageParam: (page) => page.nextCursor,
  });
  const planned = new Set(links.filter((l) => l.folder === folder).map((l) => l.uid));
  const placed = (u: Unit) => (u.folders?.length ?? 0) > 0;
  const rows = (read.data?.pages.flatMap((p) => p.items) ?? []).filter(
    (u) => u.parentId === null && !u.folders?.includes(folder) && (chip === "all" || placed(u) === (chip === "other")),
  );
  const free = rows.filter((u) => !planned.has(u.uid));
  const picked = free.filter((u) => marked.has(u.uid));
  const all = free.length > 0 && picked.length === free.length;
  const put = () => {
    editAdd({ links: [...links, ...picked.map(({ uid, name }) => ({ uid, name, folder }))], added: [] });
    setMarked(new Set());
  };
  const prop = (u: Unit, name: string) => {
    const value = u.properties[name];
    return typeof value === "string" && value ? value : "—";
  };
  return (
    <div className="plan-left-body fa-wrap" style={{ minHeight: 0 }}>
      <p className="sub fa-lead">{t("add.system.about")}</p>
      <div className="lan-chips">
        {CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            className={c === chip ? "stchip on" : "stchip"}
            aria-pressed={c === chip}
            onClick={() => setChip(c)}
          >
            <span className="stchip-lab">{t(`add.system.${c}`)}</span>
          </button>
        ))}
      </div>
      <div className="fl-tools">
        <SearchBox value={typed} placeholder={t("add.system.find")} onChange={setTyped} />
        <Button primary small disabled={!picked.length} onClick={put}>
          {t("add.toPlanN", { n: picked.length })}
        </Button>
      </div>
      <div className="lan-wrap fa-tbl" style={{ overflow: "auto" }}>
        <table className="gtbl-cams lan-tbl">
          <thead>
            <tr className="gtbl-h">
              <th className="lan-chk">
                <input
                  type="checkbox"
                  aria-label={t("add.markAll")}
                  checked={all}
                  disabled={!free.length}
                  onChange={() => setMarked(new Set(all ? [] : free.map((u) => u.uid)))}
                />
              </th>
              <th>{t("add.f.name")}</th>
              <th>{t("add.f.ip")}</th>
              <th>{t("add.f.model")}</th>
              <th>{t("add.f.folder")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.uid} className="gtbl-r">
                <td className="lan-chk">
                  <input
                    type="checkbox"
                    aria-label={u.name}
                    checked={marked.has(u.uid) && !planned.has(u.uid)}
                    disabled={planned.has(u.uid)}
                    onChange={(e) =>
                      setMarked(
                        new Set([...[...marked].filter((x) => x !== u.uid), ...(e.target.checked ? [u.uid] : [])]),
                      )
                    }
                  />
                </td>
                <td>{u.name}</td>
                <td>{prop(u, "ip")}</td>
                <td>{prop(u, "model")}</td>
                <td>{t(planned.has(u.uid) ? "add.planned" : placed(u) ? "add.system.other" : "add.system.free")}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="empty" colSpan={5}>
                  {t(read.isPending ? "common.loading" : "add.system.none")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {read.hasNextPage && (
          <Button small busy={read.isFetchingNextPage} onClick={() => void read.fetchNextPage()}>
            {t("add.system.more")}
          </Button>
        )}
      </div>
    </div>
  );
}
