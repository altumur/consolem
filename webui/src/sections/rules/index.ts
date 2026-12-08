import type { SectionScreen } from "../../core/kinds/section";
import { lazyPart } from "../../ui/lazyPart";

export const rulesSection: SectionScreen = {
  Aside: lazyPart(async () => (await import("./RulesAside")).RulesAside),
  Main: lazyPart(async () => (await import("./RulesMain")).RulesMain),
};
