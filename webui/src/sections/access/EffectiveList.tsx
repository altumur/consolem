import type { CSSProperties } from "react";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Popover } from "../../ui/Popover";
import { useAccess } from "./AccessProvider";
import { decisive, height, type EffRow } from "./effRows";
import { matters, type Effective } from "./levels";
import { List } from "./List";
import { Card } from "./Page";
import { useWords } from "./useWords";
import { SourceText } from "./Why";

/** Чем выше уровень в своём ряду, тем гуще цвет. */
export function useTint() {
  const { world } = useAccess();
  return (cls: string, level: string) => {
    const h = height(world.rules, cls, level);
    return h
      ? `color-mix(in srgb, var(--bl) ${Math.round(18 + 47 * h)}%, var(--one-surface))`
      : "var(--one-surface-muted)";
  };
}

/** Найденные объекты списком. */
export function EffectiveList({ rows, many }: { rows: readonly EffRow[]; many: boolean }) {
  const t = useT();
  return (
    <Card title={t("access.foundObjects")} head={<span className="sub">{rows.length}</span>}>
      <List
        className="acc-tbl eff-tbl"
        items={rows}
        search={false}
        text={() => []}
        placeholder=""
        empty={t("access.noObjects")}
        head={() => <EffHead />}
        row={(r) => (
          <tr key={r.target.id}>
            <EffCells row={r} many={many} place />
          </tr>
        )}
      />
    </Card>
  );
}
export function EffHead() {
  const t = useT();
  return (
    <tr>
      <th>{t("access.object")}</th>
      <th>{t("access.level")}</th>
      <th>{t("access.from")}</th>
      <th />
    </tr>
  );
}

interface CellsProps {
  row: EffRow;
  many: boolean;
  /** Назвать папки объекта */
  place?: boolean;
  style?: CSSProperties;
}
export function EffCells({ row, many, place = false, style }: CellsProps) {
  const t = useT();
  const text = useText();
  const tint = useTint();
  const words = useWords();
  const { kinds } = useSystem();
  const { target, cls, main, rest, givers } = row;
  const best = decisive(row);
  const others = givers.filter((r) => r.id !== best?.role.id).map((r) => `«${r.name}»`);
  return (
    <>
      <td className="acc-cam" style={style}>
        {target.name}
        <small className="acc-cmt">
          {[
            text(kinds.get(target.kind)?.label) || words.cls(target.kind),
            ...(place ? target.folders.map(words.place) : []),
          ].join(" · ")}
        </small>
      </td>
      <td>
        <span className={row.visible ? "acc-lv" : "acc-lv no"}>
          <i className="eff-dot" style={{ background: tint(cls, main.level) }} />
          {words.level(cls, main.level)}
        </span>
        {rest.map(([c, e]) => (
          <small key={c} className="acc-cmt">
            {words.cls(c)}: {words.level(c, e.level)}
          </small>
        ))}
      </td>
      <td className="sub">
        {best ? (
          <>
            {many && `${t("access.roleNamed", { name: best.role.name })}: `}
            <SourceText role={best.role} cls={cls} object={target.id} at={best} />
          </>
        ) : (
          t("access.eff.from.none")
        )}
        {others.length > 0 &&
          ` · ${t(main.by === "join" ? "access.togetherWith" : "access.sameFrom", { list: others.join(", ") })}`}
      </td>
      <td>
        <Popover
          className="acc-menu"
          button={
            <button type="button" className="ch-act">
              {t("access.why")}
            </button>
          }
        >
          <div className="acc-why">
            <b>{t("access.whyObject", { name: target.name })}</b>
            {[[cls, main] as const, ...rest].map(([c, e]) => (
              <WhyClass key={c} cls={c} effective={e} object={target.id} />
            ))}
          </div>
        </Popover>
      </td>
    </>
  );
}

function WhyClass({ cls, effective, object }: { cls: string; effective: Effective; object: string }) {
  const t = useT();
  const words = useWords();
  const { world } = useAccess();
  return (
    <>
      <div className="acc-why-f">{words.cls(cls)}</div>
      <ul>
        {effective.parts.map((p) => {
          const off = !matters(world.rules, cls, effective, p);
          return (
            <li key={p.role.id} className={off ? "acc-why-off" : ""}>
              «{p.role.name}»: <b>{words.level(cls, p.level)}</b> —{" "}
              <SourceText role={p.role} cls={cls} object={object} at={p} />
              {off && (
                <span className="sub"> ({t(effective.by === "admin" ? "cam.acc.overAdmin" : "cam.acc.overMore")})</span>
              )}
            </li>
          );
        })}
        {!effective.parts.length && <li>{t("access.eff.from.none")}</li>}
      </ul>
      {effective.parts.length > 0 && (
        <p className="sub">
          {t(
            effective.by === "join"
              ? "access.whyJoin"
              : effective.by === "admin"
                ? "access.whyAdminRole"
                : "access.whyMax",
            {
              level: words.level(cls, effective.level),
            },
          )}
        </p>
      )}
    </>
  );
}
