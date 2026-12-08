import type { ProfileCard } from "../../core/kinds/card";
import { SizeValue } from "../../form/storage/SizeField";
import { VolumeCard } from "./VolumeCard";

export const volumeCard: ProfileCard = {
  for: "vms.volume/1",
  tabs: () => [{ id: "gen", label: "vol.tab" }],
  Card: VolumeCard,
  planValues: { sizeBytes: SizeValue },
};
