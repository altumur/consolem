import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import type { RecordingTargetRequest, Unit } from "../../../core/api/gen/contract.schemas";
import { same } from "../../../core/draft/draft";
import { setOwnSteps, useOwnSteps } from "../../../core/draft/ownStep";
import { useT } from "../../../core/i18n/I18n";
import { unitsQuery } from "../../../core/units/lists";
import { clusterOf } from "../../../tree/topology/graph";
import { clusterKey, clusterNames, useServerLabel } from "./clusters";
import { Copies } from "./Copies";

const PUT = "putUnitRecordingTarget";
const NONE: Unit[] = [];
/** «Сервер записи»: система сама ставит камеры на серверы, а её просят, где писать и где хранить копии. */
export function RecordingTarget({ unit }: { unit: Unit }) {
  const t = useT();
  const field = useId();
  const labelOf = useServerLabel();
  const { domainId } = unit;
  const { data = NONE } = useQuery(unitsQuery({ implements: "vms.server/1", ...(domainId && { domainId }) }));
  const list = data.filter((s) => s.properties["allocated"] !== false);
  const serverOf = (uid: string | null) => list.find((s) => s.uid === uid);
  const observed = unit.status?.observed?.["recordingTarget"] as Partial<RecordingTargetRequest> | null | undefined;
  const saved = { serverId: observed?.serverId ?? null, copies: observed?.copies ?? [] };
  const [step] = useOwnSteps(unit.uid, PUT);
  const { serverId, copies } = step ? (step.item.params as unknown as typeof saved) : saved;

  const textOf = (target: typeof saved) => {
    if (target.serverId === null) return t("rec.target.unset");
    const server = serverOf(target.serverId);
    const n = target.copies.length;
    return (server ? labelOf(server) : target.serverId) + (n ? `, ${t("rec.target.copiesN", { n })}` : "");
  };
  // Ждёт «Применить» со всей карточкой
  const set = (target: typeof saved) =>
    setOwnSteps(
      unit.uid,
      PUT,
      same(target, saved)
        ? []
        : [
            {
              item: { uid: unit.uid, params: { ...target } },
              alone: true,
              label: t("rec.target"),
              was: textOf(saved),
              result: textOf(target),
            },
          ],
    );

  const main = serverOf(serverId);
  const cluster = main && clusterOf(main.name);
  const keepers = copies.flatMap((id) => serverOf(id) ?? []);
  const taken = new Set(keepers.map(clusterKey));
  const hidden = clusterNames(keepers);
  return (
    <>
      <div>
        <label htmlFor={field}>{t("rec.target.main")}</label>
        <select
          id={field}
          value={serverId ?? ""}
          onChange={(e) => set(e.target.value ? { serverId: e.target.value, copies } : { serverId: null, copies: [] })}
        >
          <option value="">{t("rec.target.unset")}</option>
          {list
            .filter((s) => s.uid === serverId || !taken.has(clusterKey(s)))
            .map((s) => (
              <option key={s.uid} value={s.uid}>
                {labelOf(s)}
              </option>
            ))}
        </select>
      </div>
      {serverId === null && <p className="sub">{t("rec.target.none")}</p>}
      {cluster && <p className="sub">{t("rec.target.held", { name: cluster })}</p>}
      {hidden && <p className="sub">{t("rec.target.mainTaken", { names: hidden })}</p>}
      {serverId !== null && (
        <Copies servers={list} mainId={serverId} value={copies} onChange={(next) => set({ serverId, copies: next })} />
      )}
    </>
  );
}
