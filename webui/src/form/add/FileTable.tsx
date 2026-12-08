import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import { useT } from "../../core/i18n/I18n";
import type { CsvDevice } from "./csv";

export const STATES = ["ok", "fix", "bad"] as const;
export type State = (typeof STATES)[number];
export interface Line extends CsvDevice {
  n: number;
  state: State;
  planned: boolean;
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
  const scroll = useRef<HTMLDivElement>(null);
  const list = useVirtualizer({
    count: lines.length,
    getScrollElement: () => scroll.current,
    estimateSize: () => 36,
    overscan: 10,
  });
  const items = list.getVirtualItems();
  const above = items[0]?.start ?? 0;
  const below = list.getTotalSize() - (items.at(-1)?.end ?? 0);
  return (
    <div className="csv-preview dev-results-scroll" ref={scroll}>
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
          {above > 0 && (
            <tr style={{ height: above }}>
              <td colSpan={7} />
            </tr>
          )}
          {items.map(({ index }) => {
            const l = lines[index];
            if (!l) return null;
            const { device: d } = l;
            return (
              <tr
                key={l.n}
                data-index={index}
                ref={list.measureElement}
                className={l.skip ? "" : l.state === "bad" ? "err" : "ok"}
              >
                <td className="csv-chk">
                  <input
                    type="checkbox"
                    aria-label={t("add.mark", { name: d.ip ?? String(l.n) })}
                    checked={marked.has(l.n) && can(l)}
                    disabled={!can(l)}
                    onChange={(e) => onMark(l, e.target.checked)}
                  />
                </td>
                <td>{l.n}</td>
                <td>{d.rtsp ?? (d.ip ? `${d.ip}:${d.port ?? "80"}` : "—")}</td>
                <td>{d.vendor ?? "—"}</td>
                <td>{d.model ?? "—"}</td>
                <td>{d.name ?? "—"}</td>
                <td className={l.state === "bad" && !l.skip ? "csv-error" : undefined}>
                  {l.planned ? t("add.planned") : l.why.join(", ") || t("add.file.state.ok")}
                </td>
              </tr>
            );
          })}
          {below > 0 && (
            <tr style={{ height: below }}>
              <td colSpan={7} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
