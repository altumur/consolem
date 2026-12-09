import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { hasProfile } from "../../../core/kinds/system";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNav } from "../../../core/nav/nav";
import { unitsQuery } from "../../../core/units/lists";
import { CopyChip } from "../../../ui/CopyChip";
import { Icon } from "../../../ui/Icon";
import { compareVersions } from "../versionOf";
import { useWebText } from "./useWebText";
import { WebCard, WebField } from "./WebField";

const DRIVERS_FROM = "3.74";
const MANY = 8;

/** ONVIF-сервер: порт меняем, включают его на компьютере сервера. */
export function OnvifCard({ unit }: { unit: Unit }) {
  const t = useT();
  const { onvifEnabled: on, onvifPort: port } = useWebText(unit).web;
  const { ip, driversPackVersion: drivers } = unit.properties;
  // Порт вне 1–65535 — «нет порта» и без адреса, как в старой
  const portOk = typeof port === "number" && Number.isInteger(port) && port >= 1 && port <= 65535;
  const badge = !portOk
    ? t("web.noPort")
    : t("web.onvifBadge", { port: String(port), state: on === undefined ? "unknown" : on ? "on" : "off" });
  const enough = typeof drivers === "string" && compareVersions(drivers, DRIVERS_FROM) >= 0;
  return (
    <WebCard title={t("web.onvif")} badge={badge} off={on === false}>
      <State on={on} />
      <div className="web-body">
        <div className="web-row">
          <WebField unit={unit} name="onvifPort" />
        </div>
        {on === false && <p className="sub web-hint">{t("web.onvifLater")}</p>}
        <div className="web-addr">
          {on !== false && portOk && typeof ip === "string" && (
            <>
              <span className="web-addr-l">{t("web.onvifAddress")}</span> <CopyChip value={`${ip}:${port}`} />
            </>
          )}
        </div>
        <ul className="onvif-req">
          {typeof drivers === "string" && (
            <li className={enough ? "ok" : "bad"}>
              <Icon name={enough ? "circle-check" : "circle-x"} />{" "}
              <span>
                {t("web.onvifDrivers")} <b>{drivers}</b>.
              </span>
            </li>
          )}
          <li>
            <Icon name="network" /> <span>{t("web.onvifFirewall")}</span>
          </li>
        </ul>
        <Mjpeg unit={unit} />
      </div>
    </WebCard>
  );
}

function State({ on }: { on: boolean | undefined }) {
  const t = useT();
  if (on === undefined) return <p className="sub web-hint">{t("web.onvifWhat")}</p>;
  if (!on)
    return (
      <div className="nt" role="status">
        <span className="st-dot st-off" /> <b>{t("web.onvifOff")}</b> {t("web.onvifHow")}
      </div>
    );
  return (
    <p className="sub web-hint onvif-ok">
      <Icon name="circle-check" />{" "}
      <span>
        <b>{t("web.onvifOn")}</b> {t("web.onvifWhat")}
      </span>
    </p>
  );
}

/** Камеры сервера с кодеком MJPEG: ONVIF-сервер их не отдаёт. */
function Mjpeg({ unit }: { unit: Unit }) {
  const t = useT();
  const { kinds } = useSystem();
  const go = useNav((s) => s.go);
  const { data, isError } = useQuery({
    ...unitsQuery({ implements: "vms.camera/1", serverId: unit.uid }),
    enabled: hasProfile(kinds, "vms.camera/1"),
  });
  if (!data) return <p className="sub web-hint">{t(isError ? "web.camerasFailed" : "web.camerasRead")}</p>;
  const bad = data.filter(({ properties: { codec } }) => typeof codec === "string" && /mjpe?g/i.test(codec));
  if (!bad.length)
    return (
      <p className="sub web-hint onvif-ok">
        <Icon name="circle-check" /> <span>{t("web.noMjpeg")}</span>
      </p>
    );
  return (
    <div className="nt bk-warn" style={{ marginBlockStart: 10 }}>
      <Icon name="triangle-alert" /> {t("web.mjpeg", { n: bad.length })}
      <div className="onvif-mj">
        {bad.slice(0, MANY).map((c, i) => (
          <span key={c.uid}>
            {i > 0 && ", "}
            <button
              type="button"
              className="lk"
              onClick={() => go({ app: "hw", node: c.uid, tab: "vid" }, { link: true })}
            >
              {c.name}
            </button>
          </span>
        ))}
        {bad.length > MANY && ` ${t("web.andMore", { n: bad.length - MANY })}`}
      </div>
    </div>
  );
}
