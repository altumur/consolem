import type { SectionScreen } from "../../core/kinds/section";
import { lazyPart } from "../../ui/lazyPart";

export const journalSection: SectionScreen = {
  Aside: lazyPart(async () => (await import("./Filters")).Filters),
  Main: lazyPart(async () => (await import("./Journal")).Journal),
  Search: lazyPart(async () => (await import("./SearchField")).SearchField),
};
