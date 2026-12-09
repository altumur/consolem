import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import type { PadState } from "./usePad";
import { useWords } from "./useWords";

/** Картинка пульта: щелчок по кнопке назначает её или показывает её действия. */
export function PadPicture({ pad, model }: { pad: PadState; model: string }) {
  const t = useT();
  const { actionName } = useWords();
  const { pressed, picking } = pad;
  // Действия кнопки — в кавычках, как в старой
  const names = (button: string) =>
    pad.catalog.filter((a) => pad.now[a.id] === button).map((a) => t("plan.named", { name: actionName(a) }));
  const line = picking
    ? t("kbd.press")
    : pressed
      ? t("kbd.hit", { button: pressed, list: names(pressed).join(", ") || t("kbd.hitNone") })
      : t("kbd.look");
  return (
    <div className="kb-pic" role="group" aria-label={model}>
      <div className="kb-pic-hd">
        <Icon name="move" size={14} />
        <b>{model}</b>
      </div>
      <div className="kb-joy" aria-hidden>
        <span />
      </div>
      <div className="kb-pbs">
        {pad.buttons.map((b) => {
          const own = names(b);
          const cls = ["kb-pb", own.length && "set", pressed === b && "hit", /^[0-9*#]$/.test(b) && "num"];
          return (
            <button
              key={b}
              type="button"
              className={cls.filter(Boolean).join(" ")}
              title={own.join(" · ") || t("kbd.none")}
              onClick={() => pad.press(b)}
            >
              {b}
            </button>
          );
        })}
      </div>
      <p className="sub kb-pic-ln" role="status">
        {line}
      </p>
    </div>
  );
}
