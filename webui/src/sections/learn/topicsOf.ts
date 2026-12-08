import { hasProfile, type System } from "../../core/kinds/system";
import { CHAPTERS, topicOf, type ChapterId, type TopicId } from "./chapters";

export interface Topic {
  id: TopicId;
  chapters: ChapterId[];
}

/** Чего должно быть в системе: профиль карточки или раздел рельса. Нет — темы или главы не видно. */
const NEEDS: Partial<Record<TopicId | ChapterId, string>> = {};

export function topicsOf({ kinds, apps }: Pick<System, "kinds" | "apps">): Topic[] {
  const has = (need: string | undefined) =>
    need === undefined || (need.includes("/") ? hasProfile(kinds, need) : apps.some((a) => a.id === need));
  const topics = new Map<TopicId, Topic>();
  for (const id of CHAPTERS) {
    const topic = topicOf(id);
    if (!has(NEEDS[topic]) || !has(NEEDS[id])) continue;
    const known = topics.get(topic) ?? { id: topic, chapters: [] };
    topics.set(topic, { ...known, chapters: [...known.chapters, id] });
  }
  return [...topics.values()];
}

/** Что открыто по адресу #learn=…: глава, тема или, если такой нет, первый экран. */
export function findPlace(topics: Topic[], id: string | undefined): { topic?: Topic; chapter?: ChapterId } {
  const topic = topics.find((t) => t.id === id || id?.startsWith(`${t.id}.`));
  const chapter = topic?.chapters.find((c) => c === id);
  return { ...(topic && { topic }), ...(chapter && { chapter }) };
}
