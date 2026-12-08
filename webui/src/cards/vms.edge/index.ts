import type { ProfileCard } from "../../core/kinds/card";
import { SizeValue } from "../../form/storage/SizeField";
import { EdgeCard } from "./EdgeCard";

export const edgeCard: ProfileCard = {
  for: "vms.edge/1",
  tabs: () => [
    { id: "rep", label: "edge.tab.rep" },
    { id: "gen", label: "edge.tab.gen" },
  ],
  Card: EdgeCard,
  planValues: { sizeBytes: SizeValue },
};
