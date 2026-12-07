import type { ProfileCard } from "../../core/kinds/card";
import { CameraCard } from "./CameraCard";

export const cameraCard: ProfileCard = {
  for: "vms.camera/1",
  tabs: (_, { can }) => [
    { id: "gen", label: "cam.tab.gen" },
    { id: "vid", label: "cam.tab.vid" },
    { id: "ptz", label: "cam.tab.ptz" },
    { id: "det", label: "cam.tab.det" },
    { id: "io", label: "cam.tab.io" },
    ...(can("getAccess") ? ([{ id: "acc", label: "cam.tab.acc" }] as const) : []),
  ],
  Card: CameraCard,
};
