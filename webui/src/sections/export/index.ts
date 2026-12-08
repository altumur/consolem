import type { SectionScreen } from "../../core/kinds/section";
import { ExportList } from "./ExportList";
import { ExportPage } from "./ExportPage";
import { ExportWatch } from "./ExportWatch";

export const exportSection: SectionScreen = { Aside: ExportList, Main: ExportPage, Background: ExportWatch };
