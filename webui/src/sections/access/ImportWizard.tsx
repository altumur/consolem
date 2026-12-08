import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { Filters } from "./Controls";
import { ImportSource } from "./ImportSource";
import { List } from "./List";
import { checkImport, importChange, importSummary, type ImportResult, type ImportRow } from "./userImport";
import { useKept, Wizard } from "./Wizard";

export const EMPTY_IMPORT = { step: 0, text: "", file: "", header: true, existing: "skip" as "skip" | "update" };

/** «Импорт CSV»: источник → проверка → что будет сделано. До «В черновик» ничего не меняется. */
export function ImportWizard({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { feature } = useSystem();
  const { state, today, myId, change } = useAccess();
  const form = useKept("import", EMPTY_IMPORT);
  const { step, text, header, existing } = form.value;
  const result = text.trim()
    ? checkImport(state, text, { header, existing, sessions: feature("accessSessions"), today, myId })
    : null;
  const rows = result?.rows ?? [];
  const n = (status: ImportRow["status"]) => rows.filter((r) => r.status === status).length;
  const fatal = result?.fatal && t(result.fatal.text, result.fatal.values);
  const ready = n("new") + n("upd");
  const close = () => {
    form.drop();
    onClose();
  };
  const done = () => {
    if (!change(importChange(rows))) return;
    close();
    toast(t("access.import.done", { made: n("new"), changed: n("upd") }));
  };
  return (
    <Wizard
      title={t("access.import.title")}
      at={step}
      onStep={(to) => form.put({ step: to })}
      sum={t("access.import.sum", { made: n("new"), changed: n("upd"), skipped: n("skip"), bad: n("err") })}
      action={t("access.toDraftN", { n: ready })}
      dirty={form.dirty}
      onDone={done}
      onCancel={close}
      onClose={onClose}
      steps={[
        {
          id: "source",
          label: t("access.import.source"),
          why: result ? (fatal ?? null) : t("access.import.needText"),
          body: <ImportSource value={form.value} error={fatal ?? null} onChange={form.put} />,
        },
        {
          id: "check",
          label: t("access.review"),
          why: ready ? null : t("access.import.nothing"),
          body: result && <Check result={result} />,
        },
        { id: "do", label: t("access.import.willDo"), body: <WillDo rows={rows} /> },
      ]}
    />
  );
}

const STATUSES = ["err", "new", "upd", "skip"] as const;
function Check({ result }: { result: ImportResult }) {
  const t = useT();
  const [filter, setFilter] = useState<"all" | ImportRow["status"]>("all");
  const { rows, columns, unknown } = result;
  return (
    <>
      <p className="sub">
        {t("access.import.columns", { list: columns.join(", ") })}
        {unknown.length > 0 && ` ${t("access.import.unknown", { list: unknown.join(", ") })}`}
      </p>
      <Filters
        value={filter}
        onChange={setFilter}
        items={[
          ["all", t("access.all"), rows.length] as const,
          ...STATUSES.map(
            (s) => [s, t(`access.import.filter.${s}`), rows.filter((r) => r.status === s).length] as const,
          ),
        ]}
      />
      <List
        items={filter === "all" ? rows : rows.filter((r) => r.status === filter)}
        text={(r) => [r.login, r.name, ...r.notes.map((x) => t(x.text, x.values))]}
        placeholder={t("access.import.find")}
        empty={t("common.nothing")}
        head={() => (
          <tr>
            <th>{t("access.import.line")}</th>
            <th>{t("access.login")}</th>
            <th>{t("access.state")}</th>
          </tr>
        )}
        row={(r) => (
          <tr key={r.line} className={r.status === "err" ? "chg" : ""}>
            <td className="sub">{r.line}</td>
            <td>
              {r.login || "—"} <span className="sub">{r.name}</span>
              {r.notes.map((x, i) => (
                <div key={i} className={r.status === "err" ? "acc-bad" : "sub"}>
                  {t(x.text, x.values)}
                </div>
              ))}
            </td>
            <td>
              <span className={`acc-chip sm imp-${r.status}`}>{t(`access.import.status.${r.status}`)}</span>
            </td>
          </tr>
        )}
      />
    </>
  );
}

function WillDo({ rows }: { rows: readonly ImportRow[] }) {
  const t = useT();
  const { state } = useAccess();
  const { added, groups, lostRoles, lostGroups } = importSummary(state, importChange(rows)(state));
  const n = (status: ImportRow["status"]) => rows.filter((r) => r.status === status).length;
  const noRoles = added.filter((u) => !u.roleIds.length).length;
  const list = [
    added.length && t("access.import.made", { n: added.length }),
    added.length && t("access.import.noPassword"),
    noRoles && t("access.import.madeNoRoles", { n: noRoles }),
    n("upd") && t("access.import.changed", { n: n("upd") }),
    lostRoles && t("access.import.lostRoles", { n: lostRoles }),
    lostGroups && t("access.import.lostGroups", { n: lostGroups }),
    groups.length && t("access.import.joined", { list: groups.map((g) => `${g.name} — ${g.n}`).join(", ") }),
  ];
  return (
    <>
      <ul className="acc-impact">
        {list
          .filter((text) => typeof text === "string")
          .map((text) => (
            <li key={text} className="good">
              {text}
            </li>
          ))}
      </ul>
      {n("skip") + n("err") > 0 && (
        <p className="sub">{t("access.import.left", { skipped: n("skip"), bad: n("err") })}</p>
      )}
      <p className="acc-hint">{t("access.toDraftHint")}</p>
    </>
  );
}
