import { Fragment, type ReactNode } from "react";
import { useIntl } from "react-intl";
import type { Rule } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { wallDate } from "../../core/zone";
import { Icon } from "../../ui/Icon";
import { isBroken, isMuted } from "./model";
import { useLists } from "./queries";
import { addDays, iso } from "./schedule/math";
import { useRuleActions } from "./useRuleActions";
import { usePage } from "./view";
import { useRuleIssue } from "./ruleIssue";

/** Почему правило сейчас не действует и что с ним не так. */
export function StatusBand({ rule, now }: { rule: Rule; now: number }) {
  const t = useT();
  const intl = useIntl();
  const { can } = useSystem();
  const { modes, current } = useLists();
  const { open } = usePage();
  const { unmute } = useRuleActions();
  const issueOf = useRuleIssue();
  const { status, mute } = rule;
  const mode = status?.state === "off" ? modes.find((m) => m.id === status.modeId) : undefined;
  const link = (label: string, run: () => void) => (
    <>
      {" · "}
      <button type="button" className="lk lk-act" onClick={run}>
        {label}
      </button>
    </>
  );
  /** «20:00», «20:00 завтра», «20:00 14 дек.» */
  const when = (at: string) => {
    const day = iso(wallDate(Date.parse(at)));
    const time = intl.formatDate(at, { hour: "2-digit", minute: "2-digit" });
    if (day === iso(wallDate(now))) return time;
    if (day === iso(addDays(wallDate(now), 1))) return t("rules.tomorrow", { time });
    return `${time} ${intl.formatDate(at, { day: "numeric", month: "short" })}`;
  };
  const mutedTill = (at: string) =>
    iso(wallDate(Date.parse(at))) === iso(wallDate(now))
      ? intl.formatDate(at, { hour: "2-digit", minute: "2-digit" })
      : `${intl.formatDate(at, { day: "2-digit", month: "2-digit" })} ${intl.formatDate(at, { hour: "2-digit", minute: "2-digit" })}`;
  const parts: { id: string; text: ReactNode }[] = [];
  if (mute && isMuted(rule, now))
    parts.push({
      id: "mute",
      text: (
        <>
          {t("rules.band.mutedTill", { till: mutedTill(mute.until), by: mute.by, why: mute.reason || "none" })}
          {can("updateRules") && link(t("rules.band.unmute"), () => void unmute([rule.id]))}
        </>
      ),
    });
  if (mode)
    parts.push({
      id: "mode",
      text: (
        <>
          {t("rules.band.modeOff", {
            name: mode.name,
            src: current?.until ? current.source : "none",
            till: current?.until ? when(current.until) : "",
          })}
          {link(t("rules.modes"), () => open({ type: "modes" }))}
        </>
      ),
    });
  else if (status?.state === "off") parts.push({ id: "window", text: status.reason });
  return (
    <>
      {parts.length > 0 && (
        <div className="nt" role="status">
          <span className="rl-ic" aria-hidden="true">
            <Icon name="bell-off" />
          </span>{" "}
          {t("rules.band.off")}{" "}
          {parts.map((p, i) => (
            <Fragment key={p.id}>
              {i > 0 && "; "}
              {p.text}
            </Fragment>
          ))}
        </div>
      )}
      {isBroken(rule) && (
        <div className="nt err" role="status">
          {issueOf(rule)}
        </div>
      )}
    </>
  );
}
