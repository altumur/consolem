import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { chatFromSearch } from "../assistant/store";
import { useTurn } from "../assistant/useTurn";
import { listUnits } from "../core/api/gen/contract";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { useNames } from "../form/RefField";
import { searchKinds, setQuery, useTreeFilter } from "../tree/filter";
import { useTreeView } from "../tree/useTree";
import { Icon, type IconName } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";
import { Marked } from "../ui/Marked";
import { appLabel } from "./Rail";
import { SECTIONS } from "./sections";

const PAUSE = 250;
const FOUND = 20;
const RECENT = 6;

interface Target {
  id: string;
  head: string;
  title: string;
  sub?: string;
  /** Что будет, справа */
  mark?: string;
  icon: IconName | null;
  go: () => void;
  /** Дерево остаётся сужённым */
  keep?: boolean;
}

/** Поиск в шапке: сужает дерево, а списком показывает то, чего в дереве нет. */
export function GlobalSearch() {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const { apps, kinds } = system;
  const send = useTurn();
  const { slice } = useTreeView();
  const place = useNav((s) => s.place);
  const steps = useNav((s) => s.steps);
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

  const inTree = searchKinds(kinds, slice);
  const elsewhere = searchKinds(kinds, "all").filter((k) => !inTree.includes(k));
  const others = useQuery({
    queryKey: ["units", "elsewhere", slice, q],
    enabled: open && q.length > 1 && elsewhere.length > 0,
    staleTime: 0,
    queryFn: () => listUnits({ q, kind: elsewhere.join(","), limit: FOUND }),
  });
  const recentIds = [...new Set(steps.toReversed().flatMap((s) => s.place.node ?? []))].slice(0, RECENT);
  const names = useNames(open && !q ? recentIds : []);

  const openUnit = (node: string) => () => {
    go({ app: "hw", node, tab: "gen" }, { link: true });
  };
  const sections = apps.map((a): Target => ({
    id: `app:${a.id}`,
    head: t("search.sections"),
    title: appLabel(a, t, text),
    icon: "list",
    go: () => {
      go({ app: a.id });
    },
  }));
  const ask: Target[] =
    system.feature("assist") && typed.trim()
      ? [
          {
            id: "ask",
            head: "",
            title: t("search.ask"),
            sub: typed,
            mark: t("asst.new"),
            icon: "message-square",
            go: () => {
              void send(chatFromSearch(typed), typed);
            },
          },
        ]
      : [];
  const targets: Target[] = q
    ? [
        ...ask,
        ...(/^\d+$/.test(q)
          ? [
              {
                id: "number",
                head: t("search.filter"),
                title: t("search.number", { q }),
                icon: "search" as const,
                keep: true,
                go: () => {
                  setQuery(q, true);
                  go({ ...place, app: "hw" });
                },
              },
            ]
          : []),
        ...sections.filter((s) => s.title.toLowerCase().includes(q.toLowerCase())),
        ...apps
          .flatMap((a) => SECTIONS[a.id]?.finds?.(system, t) ?? [])
          .filter((f) => f.title.toLowerCase().includes(q.toLowerCase()))
          .slice(0, FOUND)
          .map((f): Target => ({
            id: `${f.sub} ${f.title}`,
            head: f.head ?? t("search.settings"),
            title: f.title,
            sub: f.sub,
            icon: "settings",
            go: () => {
              go(f.place, { link: true });
            },
          })),
        ...(others.data?.items ?? []).map((u): Target => ({
          id: u.uid,
          head: t("search.elsewhere"),
          title: u.name,
          sub: text(kinds.get(u.kind)?.label),
          icon: kindIcon(kinds.get(u.kind)?.icon ?? u.kind),
          go: openUnit(u.uid),
        })),
      ]
    : [
        ...recentIds.flatMap((id): Target[] => {
          const title = names.get(id);
          return title === undefined ? [] : [{ id, head: t("search.recent"), title, icon: null, go: openUnit(id) }];
        }),
        ...sections,
      ];

  const apply = (value: string) => {
    clearTimeout(timer.current);
    setQuery(value);
    if (value.trim() && place.app !== "hw") go({ app: "hw" });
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
      else if (ask[0]) {
        choose(ask[0]);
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
