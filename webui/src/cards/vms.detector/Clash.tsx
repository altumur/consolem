import { useQuery } from "@tanstack/react-query";
import { useTypeText } from "../../form/detectors/useTypeText";
import { listUnits } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsByIds } from "../../core/units/lists";
import { useNav } from "../../core/nav/nav";
import { allPages } from "../../core/units/queries";
import { rivals } from "../../form/detectors/family";
import type { FieldSchema } from "../../form/schema";

interface Rival {
  unit: Unit;
  camera: string | undefined;
}
interface Clash {
  /** Детекторы этого сервера, которые не работают вместе с нашим */
  units: Rival[];
  /** Хоть один из них включён */
  blocked: boolean;
}
type WithConflicts = FieldSchema & { "x-conflicts"?: Record<string, string[]> };
const isOn = (unit: Unit) => unit.properties["enabled"] !== false;

/** Несовместимые виды аналитики: x-conflicts схемы, на одном сервере. */
export function useClash(unit: Unit, schema: FieldSchema, camera: Unit | null): Clash {
  const field: WithConflicts | undefined = schema.properties?.["analyticsKind"];
  const codes = rivals(field?.["x-conflicts"], unit.properties["analyticsKind"]);
  const server = unit.properties["serverId"] ?? camera?.properties["serverId"];
  const { domainId } = unit;
  const { limits } = useSystem();
  const read = useQuery({
    queryKey: ["detectors", "rivals", codes, server, domainId],
    enabled: codes.length > 0 && typeof server === "string",
    queryFn: async () => {
      const all = await allPages((page) =>
        listUnits({ kind: unit.kind, limit: 1000, ...(domainId && { domainId }), ...page }),
      );
      const found = all.filter((u) => codes.includes(String(u.properties["analyticsKind"])));
      const ids = [...new Set(found.flatMap((u) => u.parentId ?? []))];
      const cameras = new Map((await unitsByIds(ids, limits.idsMax)).map((c) => [c.uid, c]));
      const at = (u: Unit) => cameras.get(u.parentId ?? "");
      return found
        .filter((u) => (u.properties["serverId"] ?? at(u)?.properties["serverId"]) === server)
        .map((u): Rival => ({ unit: u, camera: at(u)?.name }));
    },
  });
  const units = read.data ?? [];
  return { units, blocked: units.some((r) => isOn(r.unit)) };
}

export function ClashNote({ unit, clash: { units, blocked } }: { unit: Unit; clash: Clash }) {
  const t = useT();
  const typeText = useTypeText();
  const go = useNav((s) => s.go);
  const [first] = units;
  if (!first) return null;
  const mine = typeText(unit);
  const other = typeText(first.unit);
  const state = !blocked ? "second" : isOn(unit) ? "both" : "cannot";
  return (
    <div className="nt bk-warn fam-nt" role="status">
      <b>{t(`det.clash.${state}`)}</b>
      <p>{t("det.clash.why", { mine, other })}</p>
      <p>{t(`det.clash.fix.${state}`, { other })}</p>
      <p>
        {`${t("det.clash.list", { other })} `}
        {units.map(({ unit: u, camera }, i) => (
          <span key={u.uid}>
            {i > 0 && ", "}
            <button
              type="button"
              className="lk"
              onClick={() => go({ app: "hw", node: u.uid, tab: "gen" }, { link: true })}
            >
              {[u.name, camera].filter(Boolean).join(" · ")}
            </button>
            {!isOn(u) && (
              <>
                {" "}
                <span className="sub">{`(${t("det.clash.off")})`}</span>
              </>
            )}
          </span>
        ))}
      </p>
    </div>
  );
}
