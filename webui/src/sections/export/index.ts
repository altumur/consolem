import type { SectionScreen } from "../../core/kinds/section";
import { lazyPart } from "../../ui/lazyPart";

export const exportSection: SectionScreen = {
  Aside: lazyPart(async () => (await import("./ExportList")).ExportList),
  Main: lazyPart(async () => (await import("./ExportPage")).ExportPage),
  filters: true,
  Background: lazyPart(async () => (await import("./ExportWatch")).ExportWatch),
};
