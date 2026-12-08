import { isOf } from "../../core/kinds/abilities";
import type { ProfileCard } from "../../core/kinds/card";
import { lazyPart } from "../../ui/lazyPart";
import { isAllocated } from "../../tree/servers/useServerMove";
import { hasNetwork } from "./ports";
import { planBlock } from "./planBlock";
import { PlanNote } from "./PlanNote";

export const serverCard: ProfileCard = {
  for: "vms.server/1",
  tabs: (unit, system) => {
    const gen = { id: "gen", label: "server.tab.gen" } as const;
    const topo = { id: "topo", label: "topo.title" } as const;
    if (!isAllocated(unit)) return [gen, topo];
    const net = system.feature("serverNetwork") || hasNetwork(system.kinds.get(unit.kind));
    return [
      gen,
      { id: "cams", label: "server.tab.cams" },
      { id: "svc", label: "server.tab.svc" },
      { id: "disk", label: "server.tab.disk" },
      ...(net ? [{ id: "net", label: "server.tab.net" } as const] : []),
      ...(isOf(system, unit.kind, "vms.webserver/1") ? [{ id: "web", label: "web.title" } as const] : []),
      topo,
    ];
  },
  Card: lazyPart(async () => (await import("./ServerCard")).ServerCard),
  PlanNote,
  planBlock,
};
