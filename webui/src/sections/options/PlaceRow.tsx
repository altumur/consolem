import { useT } from "../../core/i18n/I18n";
import { setLanguage, useLanguage } from "../../core/i18n/language";
import { setWorkplace, useWorkplace } from "../../core/workplace";
import { toast } from "../../ui/toasts";
import { Control } from "./Controls";
import { OptionRow } from "./OptionRow";
import type { Setting } from "./settings";
import { useSettingText } from "./useSettingText";

/** Опция рабочего места: значение — только в этом браузере. */
export function PlaceRow({ setting, flash }: { setting: Setting; flash: boolean }) {
  const t = useT();
  const textOf = useSettingText();
  const language = useLanguage();
  const saved = useWorkplace();
  const isLanguage = setting.control.type === "language";
  const value = isLanguage ? language : (saved[setting.id] ?? setting.initial);
  const changed = !isLanguage && value !== setting.initial;
  const write = (next: unknown) => {
    if (isLanguage) setLanguage(String(next));
    else setWorkplace(setting.id, next);
  };
  const set = (next: unknown) => {
    if (next === value) return;
    write(next);
    toast(`${t(setting.label)}: ${textOf(setting, next)} — ${t("opt.thisBrowser")}`, {
      label: t("common.undo"),
      secs: 8,
      run: () => {
        write(value);
        toast(t("opt.undone"));
      },
    });
  };
  return (
    <OptionRow setting={setting} changed={changed} flash={flash}>
      <Control setting={setting} value={value} readOnly={false} onChange={set} />
      {changed && (
        <button
          type="button"
          className="lk lk-act op-rst"
          onClick={() => {
            set(setting.initial);
          }}
        >
          {t("opt.back", { x: textOf(setting, setting.initial) })}
        </button>
      )}
    </OptionRow>
  );
}
