import type { SectionScreen } from "../core/kinds/section";
import { access } from "../sections/access/access";
import { exportSection } from "../sections/export";
import { journalSection } from "../sections/journal";
import { learnSection } from "../sections/learn";
import { optionsSection } from "../sections/options";
import { rulesSection } from "../sections/rules";

// Новый раздел — строка здесь: код раздела (core/kinds/system.ts, KnownApp) и его экран
export const SECTIONS: Readonly<Record<string, SectionScreen>> = {
  rules: rulesSection,
  acc: access,
  sys: optionsSection,
  exp: exportSection,
  log: journalSection,
  learn: learnSection,
};
