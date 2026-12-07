import type { ProfileCard } from "../../core/kinds/card";
import { CameraCard } from "./CameraCard";

export const cameraCard: ProfileCard = {
  for: "vms.camera/1",
  tabs: (_, { can }) => [
    ...(can("startUnitLive") ? [{ id: "view", label: "cam.tab.view" as const }] : []),
    { id: "gen", label: "cam.tab.gen" },
  ],
  Card: CameraCard,
};
