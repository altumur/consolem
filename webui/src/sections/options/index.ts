import type { SectionScreen } from "../../core/kinds/section";
import { lazyPart } from "../../ui/lazyPart";
import { pageLabel, pagesOf } from "./pages";
import { SETTINGS } from "./settings";

export const optionsSection: SectionScreen = {
  Aside: lazyPart(async () => (await import("./Options")).OptionsList),
  Main: lazyPart(async () => (await import("./Options")).Options),
  filters: true,
  finds: (system, t) => {
    const pages = pagesOf(system);
    return [
      ...pages.map(({ id }) => ({
        title: t(pageLabel(id)),
        sub: t("rail.options"),
        place: { app: "sys", option: id },
      })),
      ...SETTINGS.filter((s) => pages.some((p) => p.id === s.page)).map((s) => ({
        title: t(s.label),
        sub: `${t("rail.options")} · ${t(pageLabel(s.page))}`,
        place: { app: "sys", option: s.id },
      })),
    ];
  },
};
