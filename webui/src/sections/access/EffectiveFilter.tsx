import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { useAccess } from "./AccessProvider";
import { ANY, hits, levelKey, sourceOf, type EffFilter } from "./effectiveHits";
import type { EffRow } from "./effRows";
import { roleOf } from "./model";
import { useWords } from "./useWords";

interface Props {
  rows: readonly EffRow[];
  value: EffFilter;
  onChange: (value: EffFilter) => void;
}
/** Поиск объекта и отбор. У каждого значения — сколько объектов оно даст вместе с остальными. */
export function EffectiveFilter({ rows, value, onChange }: Props) {
  const t = useT();
  const text = useText();
  const words = useWords();
  const { kinds } = useSystem();
  const { state, world } = useAccess();
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<EffFilter>) => {
    const next = { ...value, ...patch };
    onChange(Object.values(next).every((v) => v === "") ? ANY : next);
  };
  const count = Object.entries(value).filter(([k, v]) => k !== "q" && v).length;
  const choice = (
    key: keyof EffFilter,
    label: string,
    of: (row: EffRow) => readonly string[],
    name: (v: string) => string,
  ): ReactNode => {
    const found = new Map<string, number>();
    for (const r of rows.filter((x) => hits(x, { ...value, [key]: "" }, world.folders)))
      for (const v of of(r)) found.set(v, (found.get(v) ?? 0) + 1);
    if (value[key] && !found.has(value[key])) found.set(value[key], 0);
    if (found.size < 2 && !value[key]) return null;
    return (
      <select
        className="acc-fsel"
        aria-label={label}
        value={value[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      >
        <option value="">{t("access.anyOf", { label })}</option>
        {[...found].map(([v, n]) => (
          <option key={v} value={v}>
            {`${label}: ${name(v)} (${n})`}
          </option>
        ))}
      </select>
    );
  };
  return (
    <>
      <div className="eff-facet-bar">
        <div className="sq lst-sq">
          <span className="sq-lead">
            <Icon name="search" />
          </span>
          <input
            type="text"
            value={value.q}
            placeholder={t("access.checkObject")}
            aria-label={t("access.checkObject")}
            onChange={(e) => set({ q: e.target.value })}
          />
        </div>
        <Button small aria-expanded={open} onClick={() => setOpen(!open)}>
          {t(open ? "access.hideFilter" : "access.showFilter")}
          {count > 0 && ` · ${count}`}
        </Button>
        {count > 0 && (
          <button type="button" className="lk lk-act" onClick={() => onChange(value.q ? { ...ANY, q: value.q } : ANY)}>
            {t("access.resetFilter")}
          </button>
        )}
      </div>
      {open && (
        <div className="acc-filts">
          {choice(
            "visible",
            t("access.eff.visible"),
            (r) => [r.visible ? "yes" : "no"],
            (v) => t(v === "yes" ? "access.eff.sees" : "access.eff.seesNot"),
          )}
          {choice(
            "kind",
            t("access.eff.kind"),
            (r) => [r.target.kind],
            (v) => text(kinds.get(v)?.label) || words.cls(v),
          )}
          {choice(
            "level",
            t("access.eff.level"),
            (r) => [levelKey(r)],
            (v) => {
              const [cls = "", level = ""] = v.split("|");
              return `${words.cls(cls)} — ${words.level(cls, level)}`;
            },
          )}
          {choice(
            "role",
            t("access.eff.role"),
            (r) => r.givers.map((g) => g.id),
            (v) => roleOf(state, v)?.name ?? v,
          )}
          {choice(
            "source",
            t("access.eff.source"),
            (r) => [sourceOf(r)],
            (v) => t(`access.eff.from.${v as ReturnType<typeof sourceOf>}`),
          )}
          {choice("folder", t("access.folder"), (r) => r.target.folders, words.place)}
        </div>
      )}
    </>
  );
}
