import { setScheduleParts } from "../core/scheduleParts";
import { planSize, useAdd } from "../form/add/store";
import { useWizard } from "../form/detectors/wizard/draft";
import { useArchiveWizard } from "../form/storage/newArchive/draft";
import { useAnyWizard } from "../sections/access/wizardStore";
import { useAddServers } from "../tree/servers/openAddServers";
import { lazyPart } from "../ui/lazyPart";

// Окна и страницы, которых нет на экране при запуске: отдельные файлы сборки
export const Dock = lazyPart(async () => (await import("../assistant/Dock")).Dock);
export const SelectionPage = lazyPart(async () => (await import("../tree/bulk/SelectionPage")).SelectionPage);
export const DetectorsPage = lazyPart(async () => (await import("../tree/detectors/DetectorsPage")).DetectorsPage);
export const RulesCard = lazyPart(async () => (await import("../form/rules/RulesCard")).RulesCard);
const rulePreview = () => import("../sections/rules/RulePreview");
export const RULE_PARTS = {
  Rule: lazyPart(async () => (await rulePreview()).RulePreview),
  Schedule: lazyPart(async () => (await rulePreview()).SchedulePreview),
  Learn: lazyPart(async () => (await import("../sections/learn/LearnLinks")).LearnLinks),
};

const Add = lazyPart(async () => (await import("../form/add/AddWizard")).AddWizard);
const Detectors = lazyPart(async () => (await import("../form/detectors/wizard/DetectorWizard")).DetectorWizard);
const Servers = lazyPart(async () => (await import("../tree/servers/AddServers")).AddServers);
const Archive = lazyPart(async () => (await import("../form/storage/newArchive/NewArchive")).NewArchive);
const Access = lazyPart(async () => (await import("../sections/access/Wizards")).Wizards);

/** Мастера открывают отовсюду, поэтому они — у самой консоли. */
export function Wizards() {
  const adding = useAdd((s) => s.open || planSize(s) > 0);
  const detectors = useWizard((s) => s.draft !== null);
  const servers = useAddServers() !== null;
  const archive = useArchiveWizard((s) => s.draft !== null);
  const access = useAnyWizard();
  return (
    <>
      {detectors && <Detectors />}
      {adding && <Add />}
      {servers && <Servers />}
      {archive && <Archive />}
      {access && <Access />}
    </>
  );
}

const schedule = () => import("../sections/rules/schedule/cardParts");
setScheduleParts({
  Text: lazyPart(async () => (await schedule()).ScheduleText),
  Never: lazyPart(async () => (await schedule()).NeverActive),
  New: lazyPart(async () => (await schedule()).NewSchedule),
});
