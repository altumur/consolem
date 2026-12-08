import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { useTreeFilter } from "../../tree/filter";
import { useFoundHere } from "../../tree/foundCount";
import { Chevron } from "../../ui/Chevron";
import { Icon, type IconName } from "../../ui/Icon";
import { Marked } from "../../ui/Marked";
import { matches } from "../../ui/pages";
import type { ChapterId } from "./chapters";
import { findPlace, topicsOf, type Topic } from "./topicsOf";

/** Список слева: темы и главы. */
export function LearnAside() {
  const t = useT();
  const topics = topicsOf(useSystem());
  const open = useNav((s) => s.place.topic);
  const here = findPlace(topics, open);
  const q = useTreeFilter((s) => s.q);
  const home = matches(q, t("learn.home"));
  const found = topics.flatMap((topic) => {
    const shown = topic.chapters.filter((id) => matches(q, t(`learn.t.${id}`), t(`learn.t.${topic.id}`)));
    return shown.length ? [{ topic, shown }] : [];
  });
  useFoundHere((home ? 1 : 0) + found.reduce((n, f) => n + 1 + f.shown.length, 0));
  return (
    <aside id="aside">
      <div className="tree" id="tree">
        {home && <Row id="home" icon="graduation-cap" name={t("learn.home")} on={!here.topic} />}
        {found.map(({ topic, shown }) => (
          <TopicRows key={topic.id} topic={topic} shown={shown} here={here} />
        ))}
        {!home && !found.length && <div className="sub rl-none">{t("common.nothing")}</div>}
      </div>
    </aside>
  );
}

interface TopicProps {
  topic: Topic;
  /** Главы, которые нашёл поиск */
  shown: ChapterId[];
  here: ReturnType<typeof findPlace>;
}
function TopicRows({ topic, shown, here }: TopicProps) {
  const t = useT();
  const searching = useTreeFilter((s) => s.q !== "");
  const inside = here.topic?.id === topic.id;
  // Открыли главу — тема раскрыта; дальше её сворачивает и раскрывает человек
  const [seen, setSeen] = useState(inside);
  const [open, setOpen] = useState(inside);
  if (inside !== seen) {
    setSeen(inside);
    if (inside) setOpen(true);
  }
  const on = inside && !here.chapter;
  return (
    <>
      <Row
        id={topic.id}
        icon="book-open"
        name={t(`learn.t.${topic.id}`)}
        on={on}
        open={open || searching}
        onToggle={() => setOpen(!open)}
        meta={<span className="n-cnt">{topic.chapters.length}</span>}
      />
      {(open || searching) &&
        shown.map((id) => (
          <Row key={id} id={id} icon="play" name={t(`learn.t.${id}`)} on={here.chapter === id} child />
        ))}
    </>
  );
}

interface RowProps {
  id: string;
  icon: IconName;
  name: string;
  on: boolean;
  child?: boolean;
  open?: boolean;
  onToggle?: () => void;
  meta?: ReactNode;
}
function Row({ id, icon, name, on, child = false, open, onToggle, meta }: RowProps) {
  const go = useNav((s) => s.go);
  const q = useTreeFilter((s) => s.q);
  const choose = () => {
    if (on) onToggle?.();
    else go({ app: "learn", topic: id });
  };
  return (
    <div
      className={on ? "n on" : "n"}
      role="button"
      tabIndex={0}
      aria-current={on ? "page" : undefined}
      aria-expanded={open}
      style={child ? ({ "--l": 1 } as React.CSSProperties) : undefined}
      onClick={choose}
      onKeyDown={(e) => {
        if (e.key === "Enter") choose();
      }}
    >
      <span
        className="tw"
        onClick={(e) => {
          if (!onToggle) return;
          e.stopPropagation();
          onToggle();
        }}
      >
        {open !== undefined && <Chevron open={open} />}
      </span>
      <span className="ici">
        <Icon name={icon} />
      </span>
      <span className="nm">
        <Marked text={name} q={q} />
      </span>
      {meta && <span className="n-meta">{meta}</span>}
    </div>
  );
}
