import type { ProfileCard } from "../../core/kinds/card";
import { lazyPart } from "../../ui/lazyPart";
import { deviceItems } from "./config/command";
import { ExtraArchivesValue } from "./rec/ExtraArchivesValue";

export const cameraCard: ProfileCard = {
  for: "vms.camera/1",
  tabs: (_, { can }) => [
    ...(can("startUnitLive") ? ([{ id: "view", label: "cam.tab.view" }] as const) : []),
    { id: "gen", label: "cam.tab.gen" },
    { id: "vid", label: "cam.tab.vid" },
    { id: "ptz", label: "cam.tab.ptz" },
    { id: "rec", label: "cam.tab.rec" },
    { id: "det", label: "cam.tab.det" },
    { id: "io", label: "cam.tab.io" },
    ...(can("getAccess") ? ([{ id: "acc", label: "cam.tab.acc" }] as const) : []),
  ],
  Card: lazyPart(async () => (await import("./CameraCard")).CameraCard),
  HeadActions: lazyPart(async () => (await import("./copy/CopyDialog")).CopyButton),
  menu: ({ actions = [] }) => deviceItems(actions.map((a) => a.id)),
  planValues: { extraArchives: ExtraArchivesValue },
};
