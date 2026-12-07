import { Fragment } from "react";
import { useT } from "../../../core/i18n/I18n";
import type { MessageKey } from "../../../core/i18n/languages";
import { Icon } from "../../../ui/Icon";

// Клавиша — надпись на ней, действие мышью — ключ словаря
const KEYS: [title: MessageKey, rows: [keys: (string | { say: MessageKey })[], what: MessageKey][]][] = [
  [
    "view.keys.video",
    [
      [[{ say: "view.keys.space" }, "K"], "view.keys.toggle"],
      [["←", "J"], "view.keys.back"],
      [["→", "L"], "view.keys.forward"],
      [[","], "view.keys.prevFrame"],
      [["."], "view.keys.nextFrame"],
      [["Shift + ,"], "view.keys.slower"],
      [["Shift + ."], "view.keys.faster"],
      [["End"], "view.keys.live"],
      [["F"], "view.keys.full"],
      [["M"], "view.keys.mute"],
      [["?"], "view.keys.help"],
      [["−", "+"], "view.keys.scale"],
      [["Esc"], "view.keys.close"],
    ],
  ],
  [
    "view.keys.timeline",
    [
      [["←", "→"], "view.keys.skip"],
      [["PageUp", "PageDown"], "view.keys.skipMinute"],
      [["Home"], "view.keys.start"],
      [["End"], "view.keys.live"],
      [["Enter"], "view.keys.toggle"],
      [["−", "+"], "view.keys.scale"],
    ],
  ],
  [
    "view.keys.mouse",
    [
      [[{ say: "view.keys.click" }], "view.keys.toggle"],
      [[{ say: "view.keys.double" }], "view.keys.toFull"],
      [[{ say: "view.keys.drag" }], "view.keys.seek"],
      [[{ say: "view.keys.clickTimeline" }], "view.keys.playFrom"],
      [[{ say: "view.keys.wheel" }], "view.keys.scale"],
    ],
  ],
];

/** Справка по клавишам поверх кадра: видна и на весь экран. */
export function KeysHelp({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <div className="vw-keys" role="dialog" aria-label={t("view.keys")}>
      <div className="vw-keys-h">
        <b>{t("view.keys")}</b>
        <span className="vw-grow" />
        <button type="button" className="vw-cb" aria-label={t("common.close")} onClick={onClose}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <p className="vw-keys-n">{t("view.keys.note")}</p>
      <div className="vw-keys-g">
        {KEYS.map(([title, rows]) => (
          <section key={title}>
            <h4>{t(title)}</h4>
            <table>
              <tbody>
                {rows.map(([keys, what]) => (
                  <tr key={what}>
                    <td>
                      {keys.map((k, i) => (
                        <Fragment key={i}>
                          {i > 0 && <span className="vw-or">{t("view.keys.or")}</span>}
                          <kbd className={title === "view.keys.mouse" ? "m" : undefined}>
                            {typeof k === "string" ? k : t(k.say)}
                          </kbd>
                        </Fragment>
                      ))}
                    </td>
                    <td>{t(what)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}
