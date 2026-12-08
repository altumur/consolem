import type { AssistLearnLink } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { learnCatalog } from "../../core/learn/catalog";
import { useNav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { PlayButton } from "./PlayButton";
import { findPlace, topicsOf, type Topic } from "./topicsOf";

const MAX = 3;

/** Учебные главы из ответа ассистента. Из ответа берём только ID, слова — свои. */
export function LearnLinks({ links }: { links: AssistLearnLink[] }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const topics = topicsOf(useSystem());
  const found = links.slice(0, MAX).map((link) => resolve(link, topics));
  const notes = new Set(found.filter((f) => typeof f === "string"));
  if (!learnCatalog.available) return <div className="asst-line">{t("asst.learn")}</div>;
  return (
    <>
      {found.map((f) =>
        typeof f === "string" ? null : (
          <div key={f.chapter} className="asst-learn">
            <div className="asst-learn-t">{t(`learn.t.${f.chapter}`)}</div>
            <div className="sub">{t(`learn.t.${f.topic.id}`)}</div>
            <div className="asst-learn-goal">{t(`learn.t.${f.chapter}.why`)}</div>
            <PlayButton topic={f.topic.id} chapter={f.chapter} label={t("learn.openExample")} primary />
          </div>
        ),
      )}
      {[...notes].map((note) => (
        <div key={note} className="asst-line">
          <span>{t(`learn.link.${note}`)}</span>
          <Button small onClick={() => go({ app: "learn" }, { link: true })}>
            {t("learn.catalog")}
          </Button>
        </div>
      ))}
    </>
  );
}

function resolve(link: AssistLearnLink, topics: Topic[]) {
  if (link.catalog !== learnCatalog.version) return "version";
  const { topic, chapter } = findPlace(topics, link.chapter);
  return topic && chapter && topic.id === link.topic ? { topic, chapter } : "unknown";
}
