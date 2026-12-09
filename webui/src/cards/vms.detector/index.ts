import type { ProfileCard } from "../../core/kinds/card";
import { planLines } from "./planLines";
import { planWords } from "./planWords";
import { lazyPart } from "../../ui/lazyPart";

const tabs: ProfileCard["tabs"] = () => [{ id: "gen", label: "card.main" }];

export const detectorCard: ProfileCard = {
  for: "vms.detector/1",
  tabs,
  planOnOff: true,
  // Как в старой: названия строк плана — без группы, свои у условий срабатывания
  planGroups: false,
  planNames: {
    minDurationSec: "det.plan.minDuration",
    confidence: "det.confidence",
    crowdMin: "det.crowdMin",
    crowdHoldSec: "det.plan.crowdHold",
    stillSec: "det.plan.still",
  },
  planDropped: "det.dropped",
  planWords,
  planLines,
  planFoot: "det.plan.foot",
  planText: ([, name, field], _, t) => {
    if (name !== "neuralFilter" && name !== "neuralNet") return {};
    if (field === "processor") return { label: { text: t("det.plan.processor") } };
    if (name === "neuralNet") return {};
    if (field === "enabled") return { label: { text: t("det.neuralFilter") } };
    return field === "file" ? { label: { text: t("det.nn.filterFile") } } : {};
  },
  Card: lazyPart(async () => (await import("./DetectorCard")).DetectorCard),
};
/** Поддетектор открывает окно своего детектора. */
export const subdetectorCard: ProfileCard = {
  for: "vms.subdetector/1",
  tabs,
  Card: lazyPart(async () => (await import("./DetectorCard")).SubdetectorCard),
};
