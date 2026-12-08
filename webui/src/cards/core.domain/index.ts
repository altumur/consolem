import type { ProfileCard } from "../../core/kinds/card";
import { lazyPart } from "../../ui/lazyPart";
import { hasProfile } from "../../core/kinds/system";
import { kindsOfView, NO_KINDS } from "../../core/units/lists";
import { LIST_KINDS } from "./faceLists";

export const domainCard: ProfileCard = {
  for: "core.domain/1",
  tabs: (_, system) => {
    const servers = hasProfile(system.kinds, "vms.server/1");
    const list = [
      { id: "flds", label: "domain.tab.folders", on: system.layouts.some((l) => l.id === "folders") },
      { id: "gen", label: "domain.tab.gen", on: true },
      { id: "cams", label: "domain.tab.devices", on: kindsOfView(system, "cam") !== NO_KINDS },
      { id: "srvs", label: "domain.tab.servers", on: servers },
      { id: "lists", label: "domain.tab.lists", on: LIST_KINDS.some((k) => system.kinds.has(k)) },
      { id: "lic", label: "domain.tab.licenses", on: system.can("listLicenseKeys") },
      { id: "topo", label: "domain.tab.topology", on: servers },
    ] as const;
    return list.filter((x) => x.on);
  },
  Card: lazyPart(async () => (await import("./DomainCard")).DomainCard),
};
