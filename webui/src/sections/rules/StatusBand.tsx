import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import type { Rule } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Icon } from "../../ui/Icon";
import { isBroken, isMuted } from "./model";
import { useLists } from "./queries";
import { useRuleActions } from "./useRuleActions";
import { usePage } from "./view";
import { useIssueText } from "./words";

/** Почему правило сейчас не действует и что с ним не так. */
export function StatusBand({ rule, now }: { rule: Rule; now: number }) {
  const t = useT();
  const intl = useIntl();
  const { can } = useSystem();
  const { modes } = useLists();
  const { open } = usePage();
  const { unmute } = useRuleActions();
  const issueText = useIssueText();
  const { status, mute } = rule;
  const mode = status?.state === "off" ? modes.find((m) => m.id === status.modeId) : undefined;
  const link = (label: string, run: () => void) => (
    <button type="button" className="lk lk-act" onClick={run}>
      {label}
    </button>
  );
  const parts: { id: string; text: ReactNode; action?: ReactNode }[] = [];
  if (mute && isMuted(rule, now)) {
    const until = intl.formatDate(mute.until, { dateStyle: "short", timeStyle: "short" });
    parts.push({
      id: "mute",
      text: t("rules.band.muted", { until, by: mute.by, reason: mute.reason || "—" }),
      action: can("updateRules") && link(t("rules.band.unmute"), () => void unmute([rule.id])),
    });
  }
  if (mode)
    parts.push({
      id: "mode",
      text: t("rules.band.mode", { name: mode.name }),
      action: link(t("rules.modes"), () => open({ type: "modes" })),
    });
  else if (status?.state === "off") parts.push({ id: "window", text: status.reason });
  return (
    <>
      {parts.length > 0 && (
        <div className="nt" role="status">
          <Icon name="bell-off" /> {t("rules.band.idle")}
          {parts.map((p) => (
            <span key={p.id}>
              {" "}
              {p.text} {p.action}
            </span>
          ))}
        </div>
      )}
      {isBroken(rule) && (
        <div className="nt err" role="status">
          {issueText(status?.reason ?? "")}
        </div>
      )}
    </>
  );
}
