import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { useT } from "../core/i18n/I18n";
import { useMark, useSelection } from "./selection";

/** Строка над таблицей: сколько отмечено и как отметить всё. page — строки на экране, all — все по фильтру. */
export function MarkBanner({ page, all }: { page: readonly string[]; all: readonly string[] }) {
  const t = useT();
  const mark = useMark();
  const marked = useSelection((s) => s.ids);
  const n = all.filter((id) => marked.has(id)).length;
  if (!n) return null;
  const wide = all.length > page.length;
  const b = (parts: ReactNode[]) => <b>{parts}</b>;
  const drop = (
    <button type="button" className="lk lk-act" onClick={() => mark(all, false)}>
      {t("tree.banner.drop")}
    </button>
  );
  const more = (
    <button type="button" className="lk lk-act" onClick={() => mark(all, true)}>
      {t(wide ? "tree.banner.markFound" : "tree.banner.markAll", { n: all.length })}
    </button>
  );
  if (n === all.length)
    return (
      <div className="ts-banner">
        <FormattedMessage id={wide ? "tree.banner.allFound" : "tree.banner.all"} values={{ n, b }} /> · {drop}
      </div>
    );
  return (
    <div className="ts-banner">
      <FormattedMessage
        id={wide && page.every((id) => marked.has(id)) ? "tree.banner.page" : "tree.banner.some"}
        values={{ n, total: all.length, b }}
      />{" "}
      · {more} · {drop}
    </div>
  );
}
