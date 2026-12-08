import type { SectionScreen } from "../core/kinds/section";
import { exportSection } from "../sections/export";
import { journalSection } from "../sections/journal";
import { optionsSection } from "../sections/options";

// Новый раздел — строка здесь: код раздела (core/kinds/system.ts, KnownApp) и его экран
export const SECTIONS: Readonly<Record<string, SectionScreen>> = {
  log: journalSection,
  sys: optionsSection,
  exp: exportSection,
};
