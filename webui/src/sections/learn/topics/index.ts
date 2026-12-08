import type { Place } from "../../../core/nav/link";
import type { Act } from "../../../ui/show/act";
import type { ChapterId } from "../chapters";
import tree from "./tree.json";
import folders from "./folders.json";
import detectors from "./detectors.json";
import bulk from "./bulk.json";
import storage from "./storage.json";
import wizards from "./wizards.json";
import rules from "./rules.json";
import assistant from "./assistant.json";
import assistantPanel from "./assistant-panel.json";
import edgeRep from "./edge-rep.json";
import tagTrack from "./tag-track.json";

/** Шаг показа: подпись, элемент под курсором (ui/show/find.ts) и что с ним сделать. */
export interface Step extends Partial<Act> {
  ru: string;
  en: string;
  /** Что сделать до шага, без курсора */
  before?: Act[] | undefined;
}
export interface Chapter {
  /** Где начинается глава, на чистых данных. Нет — глава продолжает предыдущую */
  open?: Place | undefined;
  steps: Step[];
}

// JSON не знает, что «do» — одно из слов Act: это проверяет topics.test.ts
export const TOPICS = {
  ...tree,
  ...folders,
  ...detectors,
  ...bulk,
  ...storage,
  ...wizards,
  ...rules,
  ...assistant,
  ...assistantPanel,
  ...edgeRep,
  ...tagTrack,
} as unknown as Record<ChapterId, Chapter>;

/** Сколько человек читает подпись, мс. */
export const readTime = ({ ru }: Step) => Math.max(2500, ru.length * 55);
const ACT_TIME = 1300;
export const minutes = (ids: ChapterId[]) => {
  const steps = ids.flatMap((id) => TOPICS[id].steps);
  const ms = steps.reduce((sum, s) => sum + readTime(s) + (s.do ? ACT_TIME : 0), 0);
  return Math.max(1, Math.round(ms / 60_000));
};
