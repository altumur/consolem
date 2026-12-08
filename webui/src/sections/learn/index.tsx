import { lazy, Suspense } from "react";
import type { SectionScreen } from "../../core/kinds/section";
import { learning } from "../../core/learn/mode";
import { LearnAside } from "./LearnAside";
import { topicsOf } from "./topicsOf";

// Темы и показ — отдельным куском: раздел открывают редко
const LearnPage = lazy(() => import("./LearnPage"));
const Show = lazy(() => import("./show/Show"));

export const learnSection: SectionScreen = {
  Aside: LearnAside,
  Main: () => (
    <Suspense>
      <LearnPage />
    </Suspense>
  ),
  ...(learning && {
    Background: () => (
      <Suspense>
        <Show />
      </Suspense>
    ),
  }),
  filters: true,
  finds: (system, t) =>
    topicsOf(system).flatMap((topic) =>
      topic.chapters.map((id) => ({
        mark: t("search.mark.learn"),
        inAside: true,
        title: t(`learn.t.${id}`),
        sub: t(`learn.t.${topic.id}`),
        place: { app: "learn", topic: id },
      })),
    ),
};
