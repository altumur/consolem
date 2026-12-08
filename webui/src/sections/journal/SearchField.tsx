import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Icon } from "../../ui/Icon";
import { Marked } from "../../ui/Marked";
import { conditionCount, withoutLast } from "./conditions";
import { journal, refine, useJournal } from "./state";
import { useSuggestions } from "./suggestions";

/** Поле шапки ищет в журнале; пункт «Вся консоль» ведёт в общий поиск. */
export function SearchField({ common }: { common: ReactNode }) {
  const { can, feature } = useSystem();
  const view = useJournal((s) => s.view);
  if (view === "ops" || !feature("journalSearch") || !can("listJournal")) return common;
  return <Field />;
}

const PAUSE = 250;

function Field() {
  const t = useT();
  const intl = useIntl();
  const typed = useJournal((s) => s.typed);
  const count = conditionCount(useJournal((s) => s.conditions));
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const { items, empty, q, asText } = useSuggestions(open);
  const at = Math.min(picked, items.length - 1);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => {
    if (typed === journal.getState().text) return;
    const timer = setTimeout(() => {
      refine((c) => c, { text: typed });
    }, PAUSE);
    return () => {
      clearTimeout(timer);
    };
  }, [typed]);

  const choose = (i: number) => {
    items[i]?.run();
    setPicked(0);
    setOpen(false);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length) setPicked((at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
      setOpen(true);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && items.length) choose(at);
      else if (typed.trim()) asText();
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (open) setOpen(false);
      else if (typed) journal.setState({ typed: "" });
    } else if (e.key === "Backspace" && !typed) refine(withoutLast);
  };
  return (
    <div className="pja-slot" style={{ display: "block" }}>
      <div className="pja-wrap pja-hd">
        <div
          className="pja-bar"
          onMouseDown={(e) => {
            if (e.target === input.current) return;
            e.preventDefault();
            input.current?.focus();
          }}
        >
          <Icon name="search" />
          <input
            ref={input}
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            placeholder={t(count ? "log.addCondition" : "log.placeholder")}
            aria-label={t("log.searchLabel")}
            aria-expanded={open}
            aria-controls="pjaSugL"
            value={typed}
            onChange={(e) => {
              journal.setState({ typed: e.target.value });
              setOpen(true);
              setPicked(0);
            }}
            onFocus={() => {
              setOpen(true);
              setPicked(0);
            }}
            onClick={() => {
              setOpen(true);
            }}
            onBlur={() => {
              setOpen(false);
            }}
            onKeyDown={onKeyDown}
          />
          {count > 0 && (
            <button
              type="button"
              className="pja-cnt"
              title={t("log.conditionsShow")}
              onClick={() => journal.setState((s) => ({ asked: s.asked + 1 }))}
            >
              {t("log.conditionCount", { n: count })}
            </button>
          )}
          <span className="pja-hint" aria-hidden="true">
            {"Ctrl K"}
          </span>
        </div>
        <div
          className="pja-sug"
          hidden={!open}
          // Поле не теряет фокус
          onMouseDown={(e) => {
            e.preventDefault();
          }}
        >
          <div role="listbox" id="pjaSugL" aria-label={t("log.suggestions")}>
            {items.map((s, i) => (
              <div key={s.key}>
                {s.group !== items[i - 1]?.group && <div className="pja-g">{s.group}</div>}
                <div
                  ref={(el) => {
                    if (open && i === at) el?.scrollIntoView({ block: "nearest" });
                  }}
                  className={i === at ? "pja-it on" : "pja-it"}
                  role="option"
                  aria-selected={i === at}
                  onClick={() => {
                    choose(i);
                  }}
                >
                  <span className="pja-l" title={s.sub ? `${s.label} · ${s.sub}` : s.label}>
                    <Marked text={s.label} q={q} />
                    {s.sub && <span className="pj-mu"> · {s.sub}</span>}
                  </span>
                  {s.count !== undefined && (
                    <span className={s.count ? "pja-n" : "pja-n z"}>{intl.formatNumber(s.count)}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          {items.length ? (
            <div className="pja-foot pj-mu">{t("log.keys")}</div>
          ) : (
            <div className="pja-none" role="status">
              {empty}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
