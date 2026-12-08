import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Chevron } from "../../ui/Chevron";
import { Icon, type IconName } from "../../ui/Icon";
import { findPlace, topicsOf, type Topic } from "./topicsOf";

/** Список слева: темы и главы. */
export function LearnAside() {
  const t = useT();
  const topics = topicsOf(useSystem());
  const open = useNav((s) => s.place.topic);
  const here = findPlace(topics, open);
  return (
    <aside id="aside">
      <div className="tree" id="tree">
        <Row id="home" icon="graduation-cap" name={t("learn.home")} on={!here.topic} />
        {topics.map((topic) => (
          <TopicRows key={topic.id} topic={topic} here={here} />
        ))}
      </div>
    </aside>
  );
}

function TopicRows({ topic, here }: { topic: Topic; here: ReturnType<typeof findPlace> }) {
  const t = useT();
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
        open={open}
        onToggle={() => setOpen(!open)}
        meta={<span className="n-cnt">{topic.chapters.length}</span>}
      />
      {open &&
        topic.chapters.map((id) => (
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
      <span className="nm">{name}</span>
      {meta && <span className="n-meta">{meta}</span>}
    </div>
  );
}
