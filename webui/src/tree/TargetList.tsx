import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { Icon } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";
import { Marked } from "../ui/Marked";
import { PopoverAt } from "../ui/Popover";
import { pressedAt } from "../ui/pressed";

interface Target {
  uid: string;
  name: string;
  /** Код значка */
  icon: string;
  /** Объект уже здесь */
  here: boolean;
  /** Выбрать нельзя */
  off: boolean;
  /** Корень: в счёт не идёт */
  top?: boolean;
}
interface Props {
  title: string;
  list: readonly Target[];
  find: string;
  hint: string;
  /** Выбирать не из чего */
  none: string;
  onPick: (uid: string) => void;
  onClose: () => void;
}
// Короткий список видно целиком: искать в нём нечего
const FIND_FROM = 8;

/** Куда перенести: список у места нажатия, выбор закрывает его. */
export function TargetList({ title, list, find, hint, none, onPick, onClose }: Props) {
  const t = useT();
  const [anchor] = useState(pressedAt);
  const [q, setQ] = useState("");
  const shown = list.filter(({ name }) => name.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (of: readonly Target[]) => of.filter((x) => !x.top).length;
  const long = list.length >= FIND_FROM;
  return (
    <PopoverAt anchor={anchor} className="tctx" onClose={onClose}>
      <div className="tctx-head">{title}</div>
      {long && (
        <div className="tf-q">
          <input
            type="text"
            autoComplete="off"
            value={q}
            placeholder={hint}
            aria-label={find}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              const to = shown.find(({ off }) => !off);
              if (e.key !== "Enter") return;
              // Иначе клавиша нажмёт ещё и кнопку, которой вернётся фокус
              e.preventDefault();
              if (to) onPick(to.uid);
            }}
          />
        </div>
      )}
      <div className="tf-list">
        {shown.map(({ uid, name, icon, here, off }) => {
          const sign = kindIcon(icon);
          return (
            <button key={uid} type="button" role="menuitem" disabled={off} onClick={() => onPick(uid)}>
              <span className="tctx-ic" aria-hidden="true">
                {sign && <Icon name={sign} />}
              </span>
              <span className="tctx-lbl">
                <Marked text={name} q={q} />
                {here && (
                  <>
                    {" "}
                    <span className="tf-here">{t("folder.here")}</span>
                  </>
                )}
              </span>
            </button>
          );
        })}
        {!shown.length && <div className="tf-none">{none}</div>}
      </div>
      {long && <div className="tf-foot">{t("folder.shown", { n: count(shown), total: count(list) })}</div>}
    </PopoverAt>
  );
}
