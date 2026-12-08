import type { ProfileCard } from "../../core/kinds/card";
import { DetectorCard, SubdetectorCard } from "./DetectorCard";

const tabs: ProfileCard["tabs"] = () => [{ id: "gen", label: "card.main" }];

export const detectorCard: ProfileCard = { for: "vms.detector/1", tabs, Card: DetectorCard };
/** Поддетектор открывает окно своего детектора. */
export const subdetectorCard: ProfileCard = { for: "vms.subdetector/1", tabs, Card: SubdetectorCard };
