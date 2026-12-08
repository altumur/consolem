import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { type User } from "./model";

// ── Выбор строк ──
export type Ids = ReadonlySet<string>;
/** Выбранные: те, кого уже нельзя выбрать, из выбора выпадают. */
export function useSelection(selectable: readonly { id: string }[]) {
  const [picked, setPicked] = useState<Ids>(new Set());
  const ids = new Set(selectable.map((x) => x.id).filter((id) => picked.has(id)));
  return { ids, set: setPicked, clear: () => setPicked(new Set()) };
}
export type Selection = ReturnType<typeof useSelection>;

export function PickAll({ page, selection }: { page: readonly { id: string }[]; selection: Selection }) {
  const t = useT();
  const n = page.filter((x) => selection.ids.has(x.id)).length;
  return (
    <th className="acc-ck">
      <input
        type="checkbox"
        aria-label={t("access.pickPage")}
        title={t("access.pickPage")}
        checked={n > 0 && n === page.length}
        ref={(el) => {
          if (el) el.indeterminate = n > 0 && n < page.length;
        }}
        onChange={(e) => {
          const on = e.target.checked;
          const next = new Set(selection.ids);
          for (const { id } of page)
            if (on) next.add(id);
            else next.delete(id);
          selection.set(next);
        }}
      />
    </th>
  );
}
export function PickOne({
  user,
  selection,
  disabled = false,
}: {
  user: User;
  selection: Selection;
  disabled?: boolean;
}) {
  const t = useT();
  return (
    <td className="acc-ck" onClick={(e) => e.stopPropagation()}>
      <input
        type="checkbox"
        className="acc-rowchk"
        aria-label={t("access.pickUser", { login: user.login })}
        title={disabled ? t("access.notYourself") : undefined}
        disabled={disabled}
        checked={selection.ids.has(user.id)}
        onChange={(e) => {
          const next = new Set(selection.ids);
          if (e.target.checked) next.add(user.id);
          else next.delete(user.id);
          selection.set(next);
        }}
      />
    </td>
  );
}
/** Сколько выбрано и что с выбранными сделать. */
export function PickBar({
  found,
  selection,
  children,
}: {
  found: readonly User[];
  selection: Selection;
  children: ReactNode;
}) {
  const t = useT();
  const n = selection.ids.size;
  const shown = new Set(found.map((u) => u.id));
  const hidden = [...selection.ids].filter((id) => !shown.has(id)).length;
  return (
    <div className="acc-bulk" role="toolbar" aria-label={t("access.bulk")}>
      <div className="l">
        <span className="cnt">
          {n ? t("access.picked", { n }) : t("access.pickedNone")}
          {hidden > 0 && <span className="sub"> · {t("access.pickedHidden", { n: hidden })}</span>}
        </span>
        {found.some((u) => !selection.ids.has(u.id)) && (
          <Button small onClick={() => selection.set(new Set([...selection.ids, ...shown]))}>
            {t("access.pickFound", { n: found.length })}
          </Button>
        )}
        {n > 0 && (
          <Button small onClick={selection.clear}>
            {t("access.pickNone")}
          </Button>
        )}
      </div>
      <div className="r">{children}</div>
    </div>
  );
}
