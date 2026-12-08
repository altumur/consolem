import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import type { CsvDevice } from "./csv";
import { closeAdd, removeRow } from "./store";
import { VirtualRows } from "./VirtualRows";

export const STATES = ["ok", "fix", "bad"] as const;
export type State = (typeof STATES)[number];
export interface Line extends CsvDevice {
  n: number;
  state: State;
  /** Строка плана */
  planned: string | undefined;
  /** Что добавили */
  added: string | undefined;
  why: string[];
}

interface TableProps {
  lines: readonly Line[];
  can: (line: Line) => boolean;
  marked: ReadonlySet<number>;
  onMark: (line: Line, on: boolean) => void;
}
/** Строки файла. */
export function FileTable({ lines, can, marked, onMark }: TableProps) {
  const t = useT();
  const [scroll, setScroll] = useState<HTMLElement | null>(null);
  const off = (l: Line) => t(l.added ? "add.file.added" : l.planned ? "add.file.planned" : "add.file.off");
  return (
    <div className="csv-preview dev-results-scroll" ref={setScroll}>
      <table>
        <thead>
          <tr>
            <th className="csv-chk" />
            <th>{t("add.file.line")}</th>
            <th>{t("add.file.address")}</th>
            <th>{t("add.f.vendor")}</th>
            <th>{t("add.f.model")}</th>
            <th>{t("add.f.name")}</th>
            <th>{t("add.file.status")}</th>
          </tr>
        </thead>
        <tbody>
          <VirtualRows scroll={scroll} count={lines.length} columns={7}>
            {(index, at) => {
              const l = lines[index];
              if (!l) return null;
              const { device: d } = l;
              const ok = can(l);
              return (
                <tr
                  key={l.n}
                  {...at}
                  className={l.added || l.planned ? "ok" : l.skip ? "" : l.state === "bad" ? "err" : "ok"}
                >
                  <td className="csv-chk">
                    <input
                      type="checkbox"
                      aria-label={t("add.mark", { name: d.ip ?? String(l.n) })}
                      checked={marked.has(l.n) && ok}
                      disabled={!ok}
                      title={ok ? undefined : off(l)}
                      onChange={(e) => onMark(l, e.target.checked)}
                    />
                  </td>
                  <td>{l.n}</td>
                  <td>{`${d.ip ?? "—"}:${d.port ?? "80"}`}</td>
                  <td>{d.vendor || "—"}</td>
                  <td>{d.model ?? "—"}</td>
                  <td>{d.name || "—"}</td>
                  <td>
                    <Status line={l} />
                  </td>
                </tr>
              );
            }}
          </VirtualRows>
        </tbody>
      </table>
    </div>
  );
}

function Status({ line: { planned, added, skip, state, why } }: { line: Line }) {
  const t = useT();
  const go = useNav((s) => s.go);
  if (added !== undefined)
    return (
      <>
        {`${t("add.added")} · `}
        <button
          type="button"
          className="lk lk-act"
          onClick={() => {
            closeAdd();
            go({ app: "hw", node: added, tab: "gen" }, { link: true });
          }}
        >
          {t("add.go")}
        </button>
      </>
    );
  if (planned !== undefined)
    return (
      <>
        {`${t("add.planned")} · `}
        <button type="button" className="lk lk-act" onClick={() => removeRow(planned)}>
          {t("add.takeOut")}
        </button>
      </>
    );
  if (skip) return t("add.file.skip");
  if (state === "bad") return <span className="csv-error">{why.join(", ")}</span>;
  return why.length ? t("add.file.fix", { why: why.join(", ") }) : t("add.file.state.ok");
}
