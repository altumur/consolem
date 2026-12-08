import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import { setQuery, useTreeFilter } from "../tree/filter";
import { Icon } from "../ui/Icon";
import { Marked } from "../ui/Marked";
import { SECTIONS } from "./sections";
import { useSearchTargets, type Target } from "./useSearchTargets";

const PAUSE = 250;

/** Поиск в шапке: сужает дерево, а списком показывает то, чего в дереве нет. */
export function GlobalSearch() {
  const t = useT();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const q = useTreeFilter((s) => s.q);
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Запрос сняли в другом месте — поле пустое
  const [seen, setSeen] = useState(q);
  if (q !== seen) {
    setSeen(q);
    if (!q) setTyped("");
  }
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
      clearTimeout(timer.current);
    };
  }, []);

  const { targets, ask } = useSearchTargets(q, typed, open);
  const apply = (value: string) => {
    clearTimeout(timer.current);
    setQuery(value);
    if (value.trim() && place.app !== "hw" && !SECTIONS[place.app]?.filters) go({ app: "hw" });
  };
  const type = (value: string) => {
    setTyped(value);
    setOpen(true);
    setAt(-1);
    clearTimeout(timer.current);
    if (!value.trim()) apply("");
    else
      timer.current = setTimeout(() => {
        apply(value);
      }, PAUSE);
  };
  const choose = ({ go: run, keep }: Target) => {
    setOpen(false);
    if (!keep) {
      clearTimeout(timer.current);
      setTyped("");
      setQuery("");
    }
    run();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const down = e.key === "ArrowDown";
    if ((down || e.key === "ArrowUp") && open) {
      e.preventDefault();
      setAt(Math.max(0, Math.min(targets.length - 1, at + (down ? 1 : -1))));
    } else if (e.key === "Enter") {
      const target = open ? targets[at] : undefined;
      if (target) choose(target);
      else if (ask) {
        choose(ask);
        e.currentTarget.blur();
      } else {
        // Набранное — фильтр: список уходит, дерево остаётся сужённым
        apply(typed);
        setOpen(false);
        e.currentTarget.blur();
      }
    } else if (e.key === "Escape") {
      // Шагами: список, потом текст
      e.preventDefault();
      if (open && targets.length) setOpen(false);
      else if (typed) type("");
      else e.currentTarget.blur();
    }
  };

  return (
    <div className="gojump" id="gojump">
      <span className="gojump-lead" aria-hidden="true">
        <Icon name="search" size={16} />
      </span>
      <input
        ref={input}
        id="gq"
        role="combobox"
        aria-expanded={open && targets.length > 0}
        aria-controls="gopop"
        aria-label={t("search.label")}
        autoComplete="off"
        placeholder={t("search.placeholder")}
        value={typed}
        onChange={(e) => {
          type(e.target.value);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onClick={() => {
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
        }}
        onKeyDown={onKeyDown}
      />
      {typed && (
        <button
          type="button"
          className="gojump-clear"
          aria-label={t("search.clear")}
          title={t("search.clear")}
          onClick={() => {
            type("");
            input.current?.focus();
          }}
        >
          <Icon name="x" size={14} />
        </button>
      )}
      <span className="gojump-hint" aria-hidden="true">
        {"Ctrl K"}
      </span>
      <div className={open && targets.length ? "gopop open" : "gopop"} id="gopop" role="listbox">
        {targets.flatMap((target, i): ReactNode[] => [
          target.head && target.head !== targets[i - 1]?.head && (
            <div key={`head ${target.id}`} className="gohead">
              {target.head}
            </div>
          ),
          <div
            key={target.id}
            className={["gores", target.id === "ask" && "goask", i === at && "on"].filter(Boolean).join(" ")}
            role="option"
            aria-selected={i === at}
            // Не click: поле потеряло бы фокус и список закрылся бы раньше
            onMouseDown={(e) => {
              e.preventDefault();
              choose(target);
            }}
          >
            {target.icon && <Icon name={target.icon} />}
            <div className="gomain">
              <div className="gott">
                <Marked text={target.title} q={q} />
              </div>
              {target.sub && <div className="gosub">{target.sub}</div>}
            </div>
            {target.mark && <span className="gokind">{target.mark}</span>}
          </div>,
        ])}
      </div>
    </div>
  );
}
