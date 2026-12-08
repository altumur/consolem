import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useSizeText } from "../../form/storage/size";
import { UnitLink } from "../../form/storage/UnitLink";
import { Refusals } from "../../form/storage/useEdits";
import type { EdgeDevice } from "../../form/storage/useEdgeDevices";
import { edgeDays, useEdgeDays } from "../../form/storage/useEdgeVolume";
import { usePullRules } from "../../form/storage/usePullRules";
import { Tiles } from "../../ui/Tiles";
import { Constant } from "./Constant";
import { Pull } from "./Pull";
import { PullRules } from "./PullRules";
import { Status } from "./Status";
import { useFramesText, useReplication } from "./useReplication";
import { What } from "./What";

/** Вкладка «Репликация»: что, как и когда сервер забирает с устройства. */
export function RepTab({ device }: { device: EdgeDevice }) {
  const t = useT();
  const { can } = useSystem();
  const sizeText = useSizeText();
  const framesText = useFramesText();
  const daysText = useEdgeDays();
  const { edge, owner, onRecorder } = device;
  const replication = useReplication(device);
  const rules = usePullRules([device]).device(device);
  const { all, frameSkip } = replication.value;
  const mode = all ? t("rec.edge.all") : rules.length ? t("rec.edge.byRules", { n: rules.length }) : t("rec.edge.none");
  return (
    <>
      <section className="card">
        <div className="ch">{t("edge.title")}</div>
        <div className="cb">
          <Refusals unit={edge} />
          <Tiles
            items={[
              { id: "size", label: t("rec.edge.size"), value: sizeText(edge.properties["sizeBytes"]) },
              { id: "keeps", label: t("edge.keeps"), value: daysText(edgeDays(device)) },
              {
                id: "link",
                label: t("edge.link"),
                value: t(edge.status?.link === "offline" ? "edge.link.off" : "edge.link.on"),
              },
              {
                id: "mode",
                label: t("rec.edge.replication"),
                value: (
                  <>
                    {mode}
                    {frameSkip !== "none" && <small className="es-mc">{framesText(frameSkip)}</small>}
                  </>
                ),
              },
            ]}
          />
          <p className="sub er-intro">
            {t(onRecorder ? "edge.in.recorder" : "edge.in.camera")}{" "}
            <UnitLink uid={owner.uid} tab={onRecorder ? "gen" : "rec"} className="lk">
              {owner.name}
            </UnitLink>
            {`. ${t(`edge.intro.${onRecorder ? "recorder" : "card"}`)}`}
          </p>
        </div>
      </section>
      <What device={device} replication={replication} rules={rules.length} />
      <div className="es-sec" role="heading" aria-level={3}>
        {t("edge.how")}
      </div>
      <Constant device={device} replication={replication} rules={rules.length} />
      <PullRules device={device} frameSkip={frameSkip} rules={rules} />
      {can("fetchUnitArchive") && <Pull device={device} frameSkip={frameSkip} />}
      <Status device={device} all={all} rules={rules.length} />
    </>
  );
}
