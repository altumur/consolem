import type { ProfileCard } from "../../core/kinds/card";
import { planWords } from "./planWords";
import { lazyPart } from "../../ui/lazyPart";

const tabs: ProfileCard["tabs"] = () => [{ id: "gen", label: "card.main" }];

export const detectorCard: ProfileCard = {
  for: "vms.detector/1",
  tabs,
  planWords,
  Card: lazyPart(async () => (await import("./DetectorCard")).DetectorCard),
};
/** Поддетектор открывает окно своего детектора. */
export const subdetectorCard: ProfileCard = {
  for: "vms.subdetector/1",
  tabs,
  Card: lazyPart(async () => (await import("./DetectorCard")).SubdetectorCard),
};
