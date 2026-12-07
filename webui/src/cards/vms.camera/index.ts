import type { ProfileCard } from "../../core/kinds/card";
import { CameraCard } from "./CameraCard";

export const cameraCard: ProfileCard = {
  for: "vms.camera/1",
  tabs: () => [{ id: "gen", label: "cam.tab.gen" }],
  Card: CameraCard,
};
