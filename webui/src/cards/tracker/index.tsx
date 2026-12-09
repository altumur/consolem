import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown, valueAt } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import type { ProfileCard } from "../../core/kinds/card";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsByIds, unitsQuery } from "../../core/units/lists";
import { SchemaCard } from "../../form/SchemaCard";
import { useUnitSchema } from "../../form/useUnitSchema";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Icon } from "../../ui/Icon";

const SOURCES = "sources";
const PATH = ["properties", SOURCES];
/** Детекторы, которые дают треки */
const TRACKING = new Set(["tracker", "neural", "humanTracker", "faceVA", "faceTV", "faceVL"]);

/** Мультикамерный трекер: поля по схеме, источники — таблицей. */
function TrackerCard({ unit, tab }: { unit: Unit; tab: string }) {
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  return (
    <SchemaCard unit={unit} schema={schema} tab={tab} hide={[SOURCES]}>
      <Sources unit={unit} />
    </SchemaCard>
  );
}

function Sources({ unit }: { unit: Unit }) {
  const t = useT();
  const { can, limits } = useSystem();
  const draft = useDrafts((s) => shown(unit, s.drafts[unit.uid], PATH));
  const uids = Array.isArray(draft) ? draft.map(String) : [];
  const detectors =
    useQuery(unitsQuery({ implements: "vms.detector/1", ...(unit.domainId !== null && { domainId: unit.domainId }) }))
      .data ?? [];
  const tracking = detectors.filter((d) => TRACKING.has(String(d.properties["analyticsKind"])));
  const cameraIds = [
    ...new Set(
      detectors
        .filter((d) => uids.includes(d.uid) || tracking.includes(d))
        .flatMap((d) => (d.parentId === null ? [] : [d.parentId])),
    ),
  ].sort();
  const cameras =
    useQuery({
      queryKey: ["units", "cameras", cameraIds],
      enabled: cameraIds.length > 0,
      queryFn: () => unitsByIds(cameraIds, limits.idsMax),
    }).data ?? [];
  const cameraOf = (d: Unit | undefined) => cameras.find((c) => c.uid === d?.parentId);
  const set = (next: string[]) => editUnit(unit, PATH, next);
  const editable = can("patchUnit") && (unit.writable?.includes(SOURCES) ?? true);
  // Убранный источник встаёт в конец списка, выбор остаётся прежним, как в старой
  const before = valueAt(unit, PATH);
  const removed = new Set(Array.isArray(before) ? before.map(String).filter((x) => !uids.includes(x)) : []);
  const offer = [...tracking.filter((d) => !removed.has(d.uid)), ...tracking.filter((d) => removed.has(d.uid))];
  const choices = offer.flatMap((d) => {
    const camera = cameraOf(d);
    const server = d.properties["serverId"] ?? camera?.properties["serverId"];
    return camera && server === unit.parentId && !uids.includes(d.uid)
      ? [{ uid: d.uid, name: `${camera.name} — ${d.name}` }]
      : [];
  });
  const [typed, setTyped] = useState("");
  const choice = choices.find((c) => c.uid === typed) ?? choices[0];
  return (
    <Card title={t("trk.sources")}>
      {uids.length ? (
        <div className="lan-wrap">
          <table className="lan-tbl lan-tbl-rec">
            <colgroup>
              {[undefined, undefined, 130, 96].map((width, i) => (
                <col key={i} style={{ width }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th>{t("trk.camera")}</th>
                <th>{t("trk.detector")}</th>
                <th>{t("trk.state")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {uids.map((uid) => {
                const detector = detectors.find((d) => d.uid === uid);
                const camera = cameraOf(detector);
                const { lat, lon } = camera?.properties ?? {};
                const ready = typeof lat === "number" && typeof lon === "number";
                return (
                  <tr key={uid}>
                    <td>{camera?.name ?? "—"}</td>
                    <td>{detector?.name ?? "—"}</td>
                    <td>
                      <span className="sub">{camera ? t(ready ? "trk.ready" : "trk.noGeo") : "—"}</span>
                    </td>
                    <td className="lan-act">
                      {editable && (
                        <Button small onClick={() => set(uids.filter((x) => x !== uid))}>
                          {t("trk.drop")}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="sub">{t("trk.none")}</p>
      )}
      {editable && choice && (
        <div className="trk-add">
          <select aria-label={t("trk.detector")} value={choice.uid} onChange={(e) => setTyped(e.target.value)}>
            {choices.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.name}
              </option>
            ))}
          </select>
          <Button small onClick={() => set([...uids, choice.uid])}>
            <Icon name="plus" size={14} /> {t("trk.add")}
          </Button>
        </div>
      )}
      <p className="sub">{t("trk.note")}</p>
    </Card>
  );
}

export const trackerCard: ProfileCard = {
  for: "kind:tracker.global",
  tabs: () => [{ id: "gen", label: "card.main" }],
  Card: TrackerCard,
  planYesNo: true,
};
