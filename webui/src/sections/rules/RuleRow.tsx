import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import type { Rule, RuleFire } from "../../core/api/gen/contract.schemas";
import { usePending } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { ContextMenu } from "../../ui/ContextMenu";
import { Icon, type IconName } from "../../ui/Icon";
import { Menu, type MenuEntry } from "../../ui/Menu";
import { isBroken, isMuted, modeOf, type RuleMode } from "./model";
import { useManyMenu } from "./useManyMenu";
import { useIdleNote, useTill } from "./idle";
import { useRuleActions } from "./useRuleActions";
import { openDialog, toggleMark, usePage, useView } from "./view";
import { useIssueText } from "./words";

const MODE_ICON: Record<RuleMode, IconName> = { off: "circle-pause", watch: "eye", work: "circle-play" };

/** Состояние правила значком. */
export function RuleIcon({ rule, size }: { rule: Rule; size?: number }) {
  const t = useT();
  const issueText = useIssueText();
  const bad = isBroken(rule);
  const label = bad
    ? t("rules.errorIs", { reason: issueText(rule.status?.reason ?? "") })
    : t(`rules.mode.${modeOf(rule)}`);
  return (
    <span className="rl-ic" role="img" aria-label={label} title={label}>
      <Icon name={bad ? "triangle-alert" : MODE_ICON[modeOf(rule)]} size={size ?? 18} />
    </span>
  );
}

/** Пункты меню правила: у строки списка и у кнопки «Ещё» карточки. */
export function useRuleMenu(rule: Rule, now: number): { state: MenuEntry[]; more: MenuEntry[] } {
  const t = useT();
  const { can } = useSystem();
  const { setMode, unmute } = useRuleActions();
  const { open } = usePage();
  const mode = modeOf(rule);
  const to = (m: RuleMode, label: string): MenuEntry => ({
    id: m,
    label,
    onPick: () => void setMode([rule.id], m),
  });
  const state: MenuEntry[] = can("updateRules")
    ? [
        ...(mode === "off" ? [to("work", t("rules.turnOn"))] : []),
        ...(mode === "watch" ? [to("work", t("rules.toWork"))] : []),
        ...(mode !== "off" ? [to("off", t("rules.turnOff"))] : []),
        ...(mode !== "watch" ? [to("watch", t("rules.toWatch"))] : []),
      ]
    : [];
  const more: MenuEntry[] = [
    ...(can("updateRules")
      ? [
          isMuted(rule, now)
            ? { id: "unmute", label: t("rules.unmute"), onPick: () => void unmute([rule.id]) }
            : { id: "mute", label: t("rules.mute"), onPick: () => openDialog({ type: "mute", ids: [rule.id] }) },
        ]
      : []),
    ...(can("createRule")
      ? [
          {
            id: "copy",
            label: t("rules.duplicate"),
            onPick: () => open({ type: "new", start: rule.start, from: rule.id }),
          },
        ]
      : []),
    ...(can("deleteObjects")
      ? [
          { id: "gap", gap: true as const },
          {
            id: "delete",
            label: t("rules.delete"),
            danger: true,
            onPick: () => openDialog({ type: "delete", ids: [rule.id] }),
          },
        ]
      : []),
  ];
  return { state, more };
}

/** Подпись пункта с местом под значок, как в меню дерева. */
function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="tctx-ic" />
      <span className="tctx-lbl">{children}</span>
    </>
  );
}

interface Props {
  rule: Rule;
  fires: RuleFire[] | undefined;
  now: number;
  title: string;
}
/** Правило в списке слева. */
export function RuleRow({ rule, fires, now, title }: Props) {
  const t = useT();
  const intl = useIntl();
  const { page, open } = usePage();
  const marked = useView((s) => s.marked.has(rule.id));
  const pending = usePending(rule.id);
  const menu = useRuleMenu(rule, now);
  const issueText = useIssueText();
  const muted = isMuted(rule, now);
  const till = useTill();
  const idle = useIdleNote(now)(rule);
  const current = page.type === "rule" && page.id === rule.id;
  const last = fires?.find((f) => f.by !== "test");
  const mode = modeOf(rule);
  const tip = [
    isBroken(rule) && `⚠ ${issueText(rule.status?.reason ?? "")}`,
    pending && t("rules.deleting"),
    mode === "watch" && t("rules.watchTip"),
    idle,
    title,
  ];
  const openRule = () => open({ type: "rule", id: rule.id });
  const many = useManyMenu(rule.id);
  const items: MenuEntry[] = many ?? [
    ...(current
      ? []
      : [
          { id: "open", label: t("rules.open"), main: true, onPick: openRule },
          { id: "gap0", gap: true as const },
        ]),
    ...menu.state,
    ...menu.more,
  ];
  const rows = items.map((item) => ("gap" in item ? item : { ...item, label: <MenuLabel>{item.label}</MenuLabel> }));
  const cls = ["n", current && "on", idle && "rl-idle", pending && "pending", marked && "mark"];
  return (
    <ContextMenu
      items={rows}
      area={
        <div
          className={cls.filter(Boolean).join(" ")}
          role="treeitem"
          aria-selected={current}
          title={tip.filter(Boolean).join("\n")}
          tabIndex={0}
          onClick={openRule}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target === e.currentTarget) openRule();
          }}
        >
          <span className="tw" />
          <span
            className={marked ? "n-chk rl-chk on" : "n-chk rl-chk"}
            role="checkbox"
            aria-checked={marked}
            aria-label={t("rules.mark", { name: rule.name })}
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              toggleMark(rule.id);
            }}
            onKeyDown={(e) => {
              if (e.key !== " " && e.key !== "Enter") return;
              e.preventDefault();
              e.stopPropagation();
              toggleMark(rule.id);
            }}
          />
          <span className={isBroken(rule) ? "ici rl-err" : "ici"}>
            <RuleIcon rule={rule} />
          </span>
          <span className="nm">{rule.name}</span>
          {muted && (
            <span
              className="rl-mute"
              role="img"
              aria-label={t("rules.mutedNow")}
              title={t("rules.mutedTill", { till: till(rule.mute?.until ?? "") })}
            >
              <Icon name="bell-off" />
            </span>
          )}
          {pending && <span className="pending-chip">{t("delete.row", { n: Math.ceil(pending.leftMs / 1000) })}</span>}
          <span className="n-meta">
            {last && (
              <span className="rl-last" title={t("rules.lastFire")}>
                {intl.formatTime(last.at)}
              </span>
            )}
            <span className="n-cnt">{fires?.length}</span>
            <span className="n-tail" />
            <span className="n-fav" aria-hidden="true" />
            <span
              style={{ display: "contents" }}
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              <Menu
                items={rows}
                button={
                  <button type="button" className="n-menu" aria-label={t("rules.actions", { name: rule.name })}>
                    <Icon name="ellipsis-vertical" size={16} />
                  </button>
                }
              />
            </span>
          </span>
        </div>
      }
    />
  );
}
