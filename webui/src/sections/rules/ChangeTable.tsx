import { useT } from "../../core/i18n/I18n";
import type { Change } from "./changes";

interface Props {
  changes: readonly Change[];
  before: string;
  after: string;
}
/** Изменения таблицей: план и сравнение версий. */
export function ChangeTable({ changes, before, after }: Props) {
  const t = useT();
  return (
    <table className="bk-table">
      <thead>
        <tr>
          <th>#</th>
          <th>{t("rules.plan.what")}</th>
          <th>{before}</th>
          <th>{after}</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((c, i) => (
          <tr key={i}>
            <td className="bk-num">{i + 1}</td>
            <td>{c.label}</td>
            <td className="bk-note">{c.before}</td>
            <td>
              <b>{c.after}</b>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** «Название: было → стало». */
export function ChangeItem({ change: c }: { change: Change }) {
  return (
    <li>
      {`${c.label}: ${c.before} → `}
      <b>{c.after}</b>
    </li>
  );
}
