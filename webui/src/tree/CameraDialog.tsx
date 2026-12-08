import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { nav } from "../core/nav/nav";
import { unitsQuery } from "../core/units/lists";
import { useNames } from "../form/RefField";
import { hostKinds, plannedHost, planMove } from "./moveToCamera";
import { TargetList } from "./TargetList";

/** К какой камере перенести: выбор ложится в план объекта. */
export function CameraDialog({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const t = useT();
  const system = useSystem();
  const hosts = useQuery(
    unitsQuery({
      kind: hostKinds(system, unit.kind).join(","),
      ...(unit.domainId && { domainId: unit.domainId }),
    }),
  ).data;
  const channels = hosts?.filter((h) => h.kind === "channel") ?? [];
  const owners = useNames([...new Set(channels.flatMap((h) => h.parentId ?? []))]);
  if (!hosts) return null;
  const now = plannedHost(unit.uid) ?? unit.parentId;
  const nameOf = ({ kind, name, parentId }: Unit) => {
    const owner = kind === "channel" && parentId !== null && owners.get(parentId);
    return owner ? `${name} · ${owner}` : name;
  };
  const pick = (uid: string) => {
    onClose();
    const host = hosts.find((h) => h.uid === uid);
    const { place, go } = nav.getState();
    if (place.node !== unit.uid) go({ ...place, app: "hw", node: unit.uid, tab: "gen" });
    if (host) planMove(unit, host, t("folder.toCamera"), hosts.find((h) => h.uid === unit.parentId)?.name);
  };
  return (
    <TargetList
      title={t("folder.who", { title: t("folder.toCamera"), who: `«${unit.name}»` })}
      list={hosts.map((h) => ({
        uid: h.uid,
        name: nameOf(h),
        icon: system.kinds.get(h.kind)?.icon ?? h.kind,
        here: h.uid === now,
        off: h.uid === now,
      }))}
      find={t("folder.findCamera")}
      hint={t("folder.findCameraHint")}
      none={t("tree.found.none")}
      onPick={pick}
      onClose={onClose}
    />
  );
}
