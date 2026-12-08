import type { SectionScreen } from "../../core/kinds/section";
import { lazyPart } from "../../ui/lazyPart";

export const access: SectionScreen = {
  Aside: lazyPart(async () => (await import("./Aside")).Aside),
  Main: lazyPart(async () => (await import("./Main")).Main),
};
