import type { CSSProperties } from "react";
import { useT } from "../../core/i18n/I18n";
import { Popover } from "../../ui/Popover";
import { useAccess } from "./AccessProvider";
import { useFolderName } from "./EffectiveFilter";
import { decisive, height, type EffRow } from "./effRows";
import { TargetIcon } from "./Ici";
import { matters, type Effective } from "./levels";
import { List } from "./List";
import { useObjectKind } from "./useObjectKind";
import { useRich } from "./useRich";
import { useNote, useOneClass, useWords } from "./useWords";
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
export function EffectiveList({ rows, many, empty }: { rows: readonly EffRow[]; many: boolean; empty: string }) {
  const t = useT();
  return (
    <List
      name="acc:eff"
      className="acc-tbl eff-tbl"
      unit="access.unit.objects"
      items={rows}
      search={false}
      text={() => []}
      placeholder=""
      empty={empty}
      head={() => <EffHead first={t("access.object")} />}
      row={(r) => (
        <tr key={r.target.id}>
          <EffCells row={r} many={many} place />
        </tr>
      )}
    />
  );
}
export function EffHead({ first }: { first: string }) {
  const t = useT();
  return (
    <tr>
      <th>{first}</th>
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
  const tint = useTint();
  const note = useNote();
  const words = useWords();
  const one = useOneClass();
  const folderName = useFolderName();
  const { target, cls, main, rest, givers } = row;
  const { name } = useObjectKind()(target);
  const best = decisive(row);
  const others = givers.filter((r) => r.id !== best?.role.id).map((r) => `«${r.name}»`);
  const places = place ? target.folders.map(folderName).join(", ") : "";
  return (
    <>
      <td className="acc-cam" style={style}>
        <TargetIcon target={target} />
        {` ${target.name}`}
        <small className="acc-cmt">{[name, places].filter(Boolean).join(" · ")}</small>
      </td>
      <td>
        <span className={row.visible ? "acc-lv" : "acc-lv no"} title={note(`levelHint.${cls}`, main.level)}>
          <i className="eff-dot" style={{ background: tint(cls, main.level) }} />
          {words.level(cls, main.level)}
        </span>
        {rest.map(([c, e]) => (
          <small key={c} className="acc-cmt">
            {`${one(c)}: ${words.level(c, e.level)}`}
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
          t("access.noActiveRoles")
        )}
        {others.length > 0 && (
          <>
            {" "}
            <span className="sub">
              {`· ${t(main.by === "join" ? "access.togetherWith" : "access.sameFrom", { list: others.join(", ") })}`}
            </span>
          </>
        )}
      </td>
      <td>
        <Popover
          gap={4}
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
  const rich = useRich();
  const words = useWords();
  const one = useOneClass();
  const { world } = useAccess();
  const { by, parts } = effective;
  const admin = parts.find((p) => p.from === "admin")?.role.name ?? "";
  const how =
    by === "admin"
      ? "access.whyAdminRole"
      : by === "join"
        ? "access.whyJoin"
        : parts.length > 1
          ? "access.whyMax"
          : "access.whyOne";
  return (
    <>
      <div className="acc-why-f">{one(cls)}</div>
      <ul>
        {parts.map((p) => {
          const off = !matters(world.rules, cls, effective, p);
          return (
            <li key={p.role.id} className={off ? "acc-why-off" : ""}>
              {`${t("access.roleTitle", { name: p.role.name })}: `}
              <b>{words.level(cls, p.level)}</b>
              {" — "}
              <SourceText role={p.role} cls={cls} object={object} at={p} />
              {off && (
                <>
                  {" "}
                  <span className="sub">({t(by === "admin" ? "cam.acc.overAdmin" : "cam.acc.overMore")})</span>
                </>
              )}
            </li>
          );
        })}
        {!parts.length && <li>{t("access.noActiveRoles")}</li>}
      </ul>
      {parts.length > 0 && <p>{rich(how, { level: words.level(cls, effective.level), name: admin })}</p>}
    </>
  );
}
