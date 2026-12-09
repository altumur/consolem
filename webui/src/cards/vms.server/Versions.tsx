import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import type { LicenseKey, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { restOf, shareOf, type Feature } from "../../core/licenses/rest";
import { productOf, useDomainKey, useLicenseText } from "../../core/licenses/useLicense";
import { useNav } from "../../core/nav/nav";
import { useNow } from "../../core/now";
import { unitsQuery } from "../../core/units/lists";
import { isAllocated } from "../../tree/servers/useServerMove";
import { Icon } from "../../ui/Icon";
import { Tiles, type Tile } from "../../ui/Tiles";
import { textOf } from "./textOf";
import { compareVersions } from "./versionOf";

const STATES = ["active", "starting", "stopped", "noLink"] as const;

/** Состояние сервера словами; сервер его не назвал — по связи. */
export function useStateText({ properties, status }: Unit): string {
  const t = useT();
  const state = properties["state"];
  const known = STATES.find((s) => s === state);
  if (known) return t(`server.state.${known}`);
  return (
    textOf(properties["stateText"]) ||
    textOf(state) ||
    t(status?.link === "offline" ? "server.state.noLink" : "server.state.active")
  );
}

/** Раздел «Версии и лицензия». */
export function Versions({ unit }: { unit: Unit }) {
  const t = useT();
  const say = useLicenseText();
  const now = useNow();
  const go = useNav((s) => s.go);
  const state = useStateText(unit);
  const outdated = useOutdated(unit);
  const domainId = unit.domainId ?? null;
  const key = useDomainKey(domainId);
  const license = () => {
    if (domainId !== null) go({ app: "hw", node: domainId, tab: "lic" }, { link: true });
  };
  const tiles: Tile[] = [];
  const add = (name: string, label: string, warn?: boolean) => {
    const value = textOf(unit.properties[name]);
    if (value) tiles.push({ id: name, label, value, warn });
  };
  add("version", t("server.ver.server"), outdated?.what === "server");
  add("clientVersion", t("server.ver.client"), outdated?.what === "client");
  add("driversPackVersion", "Drivers Pack");
  add("detectorPackVersion", "DetectorPack");
  add("hostname", t("server.ver.host"));
  tiles.push({ id: "state", label: t("server.ver.state"), value: state });
  if (key !== undefined)
    tiles.push({
      id: "lic",
      label: t("server.ver.license"),
      value: say.state(key, now),
      onOpen: license,
    });
  return (
    <>
      <Tiles items={tiles} />
      {outdated && (
        <p className="sub mc-warn-t" role="status" style={{ marginBlockStart: 10 }}>
          <Icon name="triangle-alert" /> {t(`server.ver.old.${outdated.what}`, outdated)}
        </p>
      )}
      {key !== undefined && domainId !== null && (
        <p className="sub" style={{ marginBlockStart: 10 }}>
          {key ? <KeyText licenseKey={key} domainId={domainId} /> : t("server.lic.none")}{" "}
          <button type="button" className="lk" onClick={license}>
            {t("server.lic.domain")}
          </button>{" "}
          {key && (
            <button
              type="button"
              className="lk"
              onClick={() => go({ app: "sys", option: "lic", licenseKey: key.id }, { link: true, domain: domainId })}
            >
              {t("server.lic.all")}
            </button>
          )}
        </p>
      )}
      <p className="sub">{t("server.ver.packs")}</p>
    </>
  );
}

function KeyText({ licenseKey: key, domainId }: { licenseKey: LicenseKey; domainId: string }) {
  const t = useT();
  const intl = useIntl();
  const say = useLicenseText();
  const cameras = key.features.find((f) => f.code === "cameras");
  const share = cameras && shareOf(cameras, domainId);
  const rest = (f: Feature) => {
    const { type, n } = restOf(f, domainId);
    return type === "free" ? t("server.lic.free", { n: say.total(n) }) : say.rest(f, domainId);
  };
  return [
    t("server.lic.key", { serial: key.serial, product: productOf(key) }),
    key.expiresAt
      ? t("server.lic.until", { date: intl.formatDate(key.expiresAt, { dateStyle: "long" }) })
      : t("server.lic.forever"),
    share &&
      t("server.lic.cameras", { n: share.used, total: say.total(share.limit ?? cameras.total), rest: rest(cameras) }),
  ]
    .filter(Boolean)
    .join(" ");
}

/** Сервер старше других серверов домена на связи или клиент старше сервера. */
function useOutdated({ properties, domainId }: Unit) {
  const servers = useQuery({
    ...unitsQuery({ implements: "vms.server/1", domainId: domainId ?? "" }),
    enabled: !!domainId,
  }).data;
  const own = textOf(properties["version"]);
  const client = textOf(properties["clientVersion"]);
  if (!own) return null;
  const newest = (servers ?? [])
    .filter((s) => isAllocated(s) && s.status?.link !== "offline")
    .map((s) => textOf(s.properties["version"]))
    .sort(compareVersions)
    .at(-1);
  if (newest && compareVersions(newest, own) > 0) return { what: "server", own, than: newest } as const;
  if (client && compareVersions(client, own) < 0) return { what: "client", own: client, than: own } as const;
  return null;
}
