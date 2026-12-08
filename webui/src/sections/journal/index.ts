import type { SectionScreen } from "../../core/kinds/section";
import { Filters } from "./Filters";
import { Journal } from "./Journal";
import { SearchField } from "./SearchField";

export const journalSection: SectionScreen = { Aside: Filters, Main: Journal, Search: SearchField };
