import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Icon } from "../../ui/Icon";
import { channelsOf, isRtsp, rtspUrls, type Device } from "./device";
import type { Issue } from "./issues";
import { PlanEdit } from "./PlanEdit";
import { removeRow, type PlanRow } from "./store";

interface Props {
  row: PlanRow;
  issues: readonly Issue[];
  /** null — отмечать нечего: строка одна */
  marked: boolean | null;
  open: boolean;
  /** Только что изменили вместе с другими: строка вспыхивает */
  hit: boolean;
  busy: boolean;
  onOpen: () => void;
  onMark: (on: boolean) => void;
}
/** Имя строки или, пока его нет, адрес; адрес в подписи не повторяется. */
function useTitle(d: Device) {
  const t = useT();
  const system = useSystem();
  const channels = channelsOf(system, d);
  const ip = isRtsp(system, d) ? "" : d.ip;
  const address = ip && (d.port && d.port !== "80" ? `${ip}:${d.port}` : ip);
  const model = [`${d.vendor} ${d.model}`.trim(), channels > 1 && t("add.channelsN", { n: channels })]
    .filter(Boolean)
    .join(" · ");
  const urls = isRtsp(system, d) ? rtspUrls(d) : [];
  const more = urls.length > 1 && t("add.streamsSub", { list: urls.slice(1).join(", ") });
  const name = d.name.trim();
  const title = name || address || urls[0] || "";
  return {
    title: title || model || "—",
    sub: [name && address, title && model, more].filter(Boolean).join(" · "),
  };
}

/** Строка плана; раскрытая — с полями. */
export function PlanRowView({ row, issues, marked, open, hit, busy, onOpen, onMark }: Props) {
  const t = useT();
  const problemText = useProblemText();
  const { title, sub } = useTitle(row.device);
  const { failed } = row;
  const said = [
    ...(failed
      ? [{ bad: true, text: problemText({ code: failed.code }) + (failed.field ? ` (${failed.field})` : "") }]
      : []),
    ...issues.map((i) => ({ bad: i.bad, text: t(i.key, i.values) })),
  ];
  const bad = said.some((i) => i.bad);
  const [first] = said;
  const cls = (wrong: boolean) => (wrong ? "plan-err" : "plan-warn");
  const classes = ["plan-row", failed && "fail", open && "open", marked && "picked", hit && "plan-hit"];
  return (
    <div className={classes.filter(Boolean).join(" ")}>
      <div className="plan-row-hd">
        {marked !== null && (
          <input
            type="checkbox"
            className="plan-chk"
            aria-label={t("add.mark", { name: title })}
            checked={marked}
            disabled={busy}
            onChange={(e) => onMark(e.target.checked)}
          />
        )}
        {busy ? (
          <span className="dev-spin" aria-hidden />
        ) : (
          <span className={`plan-ic ${first ? cls(bad) : "plan-ok"}`}>
            <Icon name={first ? "triangle-alert" : "circle-check"} />
          </span>
        )}
        <button type="button" className="plan-row-main" aria-expanded={open} onClick={onOpen}>
          <b>{title}</b>
          {sub && <span className="sub">{sub}</span>}
          <span className="plan-iss">
            {busy ? (
              <span className="plan-busy">{t("add.busy")}</span>
            ) : (
              <span className={first ? cls(first.bad) : "plan-ok"}>{first?.text ?? t("add.ready")}</span>
            )}
          </span>
        </button>
        <button
          type="button"
          className="plan-x"
          aria-label={t("add.remove")}
          title={t(busy ? "add.busyPlan" : "add.remove")}
          disabled={busy}
          onClick={() => removeRow(row.id)}
        >
          <Icon name="x" size={14} />
        </button>
      </div>
      {open && (
        <div className="plan-edit">
          <div className="plan-issues">
            {said.map(({ bad: wrong, text }) => (
              <div key={text} className={cls(wrong)}>
                {text}
              </div>
            ))}
          </div>
          <PlanEdit row={row} issues={issues} busy={busy} />
        </div>
      )}
    </div>
  );
}
