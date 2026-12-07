import { useState } from "react";
import { useStore } from "zustand";
import { apiStatus } from "../core/api/status";
import { useT } from "../core/i18n/I18n";
import type { MessageKey } from "../core/i18n/languages";
import { useNames } from "../form/RefField";
import { Icon } from "../ui/Icon";

const WHAT = new Map<string, MessageKey>([
  ["server", "tree.source.server"],
  ["cluster", "tree.source.cluster"],
  ["domain", "tree.source.domain"],
  ["volume", "tree.source.volume"],
  ["archive", "tree.source.archive"],
]);

/** Часть источников не ответила: списки могут быть неполными. */
export function Unavailable() {
  const t = useT();
  const gone = useStore(apiStatus, (s) => s.unavailable) ?? [];
  const [open, setOpen] = useState(false);
  const names = useNames(open ? gone.map((g) => g.id) : []);
  if (!gone.length) return null;
  return (
    <div className="nt bk-warn part-note" role="status">
      <Icon name="triangle-alert" />
      <div className="part-head">
        <span>{t("tree.unavailable")}</span>
        <button
          type="button"
          className="lk"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {t(open ? "common.hide" : "tree.unavailableWhat")}
        </button>
      </div>
      {open && (
        <ul className="part-list">
          {gone.map(({ what, id, reason }) => {
            const key = WHAT.get(what);
            return (
              <li key={`${what}${id}`}>
                {`${key ? t(key) : what} «${names.get(id) ?? id}»${reason ? `: ${reason}` : ""}`}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
