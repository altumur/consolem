import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { toast } from "../../ui/toasts";
import type { Filter, Item } from "../contents/items";
import { useKindNames } from "../contents/useKindNames";
import { selection, useMark } from "../selection";
import { bulk, changeCount, resetChange, useBulk } from "./draft";
import { inScope, SCOPE_DIMS, scopeValue, soloOf, tally } from "./scopeOf";

const b = (parts: ReactNode[]) => <b>{parts}</b>;

/** Правка идёт другим объектам: прежний черновик к ним не относится. */
export function useSetScope() {
  const t = useT();
  return (scope: Filter) => {
    if (changeCount(bulk.getState().change)) toast(t("bulk.draftDropped"));
    resetChange();
    bulk.setState({ scope });
  };
}

/** Отбор словами: «Камеры · Сервер — Офис». */
export function useScopeText() {
  const kindName = useKindNames();
  const scope = useBulk((s) => s.scope);
  return SCOPE_DIMS.flatMap((d) => {
    const value = scope[d];
    return value ? [d === "kind" ? kindName(value) : value] : [];
  }).join(" · ");
}

/** Оставить в выборке только часть; вернуть можно. */
export function useKeepOnly() {
  const t = useT();
  const mark = useMark();
  return (uids: readonly string[]) => {
    const was = [...selection.getState().ids];
    mark(uids, true, { fresh: true });
    bulk.setState({ scope: {} });
    toast(t("bulk.kept", { n: uids.length }), {
      label: t("common.undo"),
      run: () => mark(was, true, { fresh: true }),
    });
  };
}

/** «Применить к»: всем отмеченным или их части. */
export function Scope({ items }: { items: readonly Item[] }) {
  const t = useT();
  const system = useSystem();
  const kindName = useKindNames();
  const scope = useBulk((s) => s.scope);
  const set = useSetScope();
  const keep = useKeepOnly();
  const what = useScopeText();
  const targets = inScope(items, scope);
  const rows = SCOPE_DIMS.flatMap((dim) => {
    const values = tally(
      inScope(items, scope, dim).filter((i) => scopeValue(i, dim)),
      (i) => scopeValue(i, dim),
    );
    return values.length > 1 || scope[dim] ? [{ dim, values }] : [];
  });
  const solo = targets.filter((i) => soloOf(system, i.node.kind));
  const fields = targets.length - solo.length;
  const note = solo.length > 0 && (
    <span className="bk-solo-note">
      {t(fields ? "bulk.sum.solo" : "bulk.sum.soloAll", {
        fields,
        n: targets.length,
        kinds: tally(solo, (i) => i.node.kind)
          .map(([kind, n]) => t("bulk.sum.kind", { kind: kindName(kind).toLowerCase(), n }))
          .join(", "),
      })}
    </span>
  );
  return (
    <div className="bk-sum bk-scope">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t("bulk.show")}</span>
        <button type="button" className={what ? "stchip" : "stchip on"} onClick={() => what && set({})}>
          <span className="stchip-lab">{t("bulk.all")}</span>
          <span className="stchip-cnt">{items.length}</span>
        </button>
        {rows.length > 0 && <span className="sub bk-scope-or">{t("contents.orPick")}</span>}
      </div>
      {rows.map(({ dim, values }) => (
        <div className="bk-sum-row bk-facet" key={dim}>
          <span className="bk-facet-l">{t(`contents.dim.${dim}`)}</span>
          {values.map(([value, n]) => (
            <button
              key={value}
              type="button"
              className={scope[dim] === value ? "stchip bk-chip on" : "stchip bk-chip"}
              aria-pressed={scope[dim] === value}
              onClick={() => set({ ...scope, [dim]: scope[dim] === value ? "" : value })}
            >
              <span className="stchip-lab">{dim === "kind" ? kindName(value) : value}</span>
              <span className="stchip-cnt">{n}</span>
            </button>
          ))}
        </div>
      ))}
      <div className={what ? "bk-scope-sum on" : "bk-scope-sum"}>
        {what ? (
          <>
            <FormattedMessage
              id="bulk.filtered"
              values={{ n: targets.length, total: items.length, rest: items.length - targets.length, what, b }}
            />
            <button type="button" className="lk lk-act" onClick={() => keep(targets.map((i) => i.node.id))}>
              {t("bulk.only")}
            </button>
          </>
        ) : (
          <FormattedMessage id={solo.length ? "bulk.sum.marked" : "bulk.sum.all"} values={{ n: items.length, b }} />
        )}
        {note}
      </div>
    </div>
  );
}
