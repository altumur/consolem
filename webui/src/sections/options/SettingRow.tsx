import type { ReactNode } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Control } from "./Controls";
import type { Setting } from "./settings";
import { isOffline, usePolicy, useSave, useShownDomains } from "./useSettings";
import { useSettingText } from "./useSettingText";
import { same, valueOf } from "./values";

/** Опция: одно поле на все домены, а если значения разные — строка на домен. */
export function SettingRow({ setting, flash }: { setting: Setting; flash: boolean }) {
  const t = useT();
  const { can } = useSystem();
  const textOf = useSettingText();
  const policy = usePolicy();
  const domains = useShownDomains();
  const save = useSave();
  const online = domains.filter((d) => !isOffline(d));
  const offline = domains.filter(isOffline);
  const read = (d: Unit) => valueOf(setting, d, policy);
  const first = online[0];
  const value = first ? read(first) : domains[0] && read(domains[0]);
  const differs = !setting.policy && online.some((d) => !same(read(d), value));
  // Политика одна на систему: домен без связи ей не мешает
  const readOnly = setting.policy ? !can("patchAccessPolicy") : !can("patchUnit") || !first;
  const set = (targets: readonly Unit[]) => (next: unknown) => {
    const where = setting.policy
      ? t("opt.wholeSystem")
      : targets.length === 1
        ? t("opt.quoted", { x: targets[0]?.name ?? "" })
        : t("opt.domainCount", { n: targets.length });
    const tail = setting.reload ? ` · ${t("opt.afterReload")}` : "";
    save({
      setting,
      values: targets.map((d) => [d, next] as const),
      done: `${t(setting.label)}: ${textOf(setting, setting.control.type === "events" ? [] : next)} — ${where}${tail}`,
    });
  };
  const all = setting.policy ? domains.slice(0, 1) : online;
  const changed = setting.initial !== undefined && value !== undefined && !same(value, setting.initial);
  const initial = textOf(setting, setting.initial);
  const old = (d: Unit) => (
    <div key={d.uid} className="op-dom op-dom-off">
      <span className="op-dn">{d.name}</span>
      <span className="sub">{t("opt.wasValue", { x: textOf(setting, read(d)) })}</span>
    </div>
  );
  let control: ReactNode;
  if (differs)
    control = (
      <>
        {online.map((d) => (
          <div key={d.uid} className="op-dom">
            <span className="op-dn" title={d.name}>
              {d.name}
            </span>
            <span className="op-dc">
              <Control setting={setting} value={read(d)} readOnly={readOnly} onChange={set([d])} />
            </span>
          </div>
        ))}
        {offline.map(old)}
        {!readOnly && setting.control.type !== "events" && first && (
          <button
            type="button"
            className="lk lk-act op-rst"
            onClick={() => {
              set(online)(value);
            }}
          >
            {t("opt.alignAll", { x: first.name })}
          </button>
        )}
      </>
    );
  else
    control = (
      <>
        <Control setting={setting} value={value} readOnly={readOnly} onChange={set(all)} />
        {changed && !readOnly && (
          <button
            type="button"
            className="lk lk-act op-rst"
            onClick={() => {
              set(all)(setting.initial);
            }}
          >
            {t("opt.back", { x: initial })}
          </button>
        )}
        {first && !setting.policy && offline.filter((d) => !same(read(d), value)).map(old)}
      </>
    );
  return (
    <div
      className={["op-row", differs && "op-row-diff", flash && "acc-flash"].filter(Boolean).join(" ")}
      ref={(el) => {
        if (flash) el?.scrollIntoView({ block: "center" });
      }}
    >
      <div className="op-l">
        <div className="op-lb">
          {t(setting.label)}
          {changed && (
            <span className="op-bd op-bd-ch" title={t("opt.initial", { x: initial })}>
              {t("opt.changed")}
            </span>
          )}
          {setting.reload && (
            <span className="op-bd" title={t("opt.reloadTip")}>
              {t("opt.reload")}
            </span>
          )}
          {differs && <span className="op-bd op-bd-diff">{t("opt.differs")}</span>}
        </div>
        {setting.help && <div className="op-h">{t(setting.help)}</div>}
      </div>
      <div className="op-c">{control}</div>
    </div>
  );
}
