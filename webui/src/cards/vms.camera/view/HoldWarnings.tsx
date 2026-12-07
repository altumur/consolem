import { useQuery } from "@tanstack/react-query";
import { listUnits } from "../../../core/api/gen/contract";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { isOf } from "../../../core/kinds/abilities";
import { useSystem } from "../../../core/kinds/SystemProvider";
import type { System } from "../../../core/kinds/system";
import { useDuration } from "../useDuration";

const ARCHIVES_MAX = 5;

/** Виды хранилищ, куда уходят только удержания: камеры в них не пишут. */
function holdKinds(system: System): string[] {
  return [...system.kinds.values()]
    .filter((k) => {
      const about = k["x-archive"];
      const writes = about && (about.serverWide || about.recordModes.length || about.archiveModes.length);
      return isOf(system, k.kind, "vms.archive/1") && about?.admits === false && !writes;
    })
    .map((k) => k.kind);
}
interface VolumeState {
  heldBy?: string;
  incidentsLost?: Record<string, number>;
  incidentsAtRisk?: unknown[];
}

/** Том инцидентов хранит удержанное дольше архива: некому хранить — сказать. */
export function HoldWarnings({ unit: { domainId } }: { unit: Unit }) {
  const t = useT();
  const duration = useDuration();
  const system = useSystem();
  const kinds = holdKinds(system).join(",");
  const volumes = useQuery({
    queryKey: ["holdVolumes", domainId, kinds],
    enabled: kinds !== "" && system.can("listUnits"),
    staleTime: 60_000,
    queryFn: async () => {
      const archives = await listUnits({ kind: kinds, limit: ARCHIVES_MAX, ...(domainId && { domainId }) });
      const pages = await Promise.all(
        archives.items.map((a) => listUnits({ parentId: a.uid, implements: "vms.volume/1", limit: 50 })),
      );
      return pages.flatMap((p) => p.items);
    },
  });
  if (!volumes.data) return null;
  const states = volumes.data.map((v) => ({
    on: v.properties["enabled"] !== false,
    ...(v.status?.observed as VolumeState | undefined),
  }));
  const lost = states.flatMap((s) => Object.values(s.incidentsLost ?? {}));
  const atRisk = states.reduce((sum, s) => sum + (s.incidentsAtRisk?.length ?? 0), 0);
  return (
    <>
      {!states.some((s) => s.on && s.heldBy) && <div className="nt bk-warn">{t("view.holds.noHolder")}</div>}
      {lost.length > 0 && (
        <div className="nt bk-warn">
          {t("view.holds.lost", { n: lost.length, time: duration(lost.reduce((a, b) => a + b, 0)) })}
        </div>
      )}
      {atRisk > 0 && <p className="sub">{t("view.holds.atRisk", { n: atRisk })}</p>}
    </>
  );
}
