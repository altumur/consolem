import { useT } from "../../core/i18n/I18n";
import { hasAbility } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { ChildList } from "../../form/ChildList";
import { Card } from "../../ui/Card";
import { Inputs } from "./Inputs";
import { LinkCell, Signal } from "./LinkCell";
import { ModeLine } from "./ModeLine";
import { channelNo, type Parts, type TabProps } from "./parts";
import { useIoUnits } from "./useIoUnits";
import { VideoTable } from "./VideoTable";

/** «Каналы»: камеры, каналы ввода-вывода, входы, звук. */
export function ChanTab({ unit, parts }: TabProps) {
  const t = useT();
  const system = useSystem();
  const { cameras, channels, audio, sensors, relays } = parts;
  // Входы заводят здесь — им свой блок
  const own = hasAbility(system, "sensor", "create") && system.kinds.get("sensor")?.createParents?.includes(unit.kind);
  const rest = [...audio, ...(own ? [] : sensors), ...relays];
  return (
    <>
      <ModeLine unit={unit} cameras={cameras} />
      {cameras.length > 0 && <VideoTable cameras={cameras} />}
      {channels.length > 0 && <IoChannels parts={parts} />}
      {own && <Inputs unit={unit} sensors={sensors} />}
      {rest.length > 0 && <ChildList title={t(own ? "ips.rest" : "ips.restAll")} list={rest} empty="" />}
      {!own && !cameras.length && !channels.length && !rest.length && <div className="nt">{t("ips.noParts")}</div>}
    </>
  );
}

function IoChannels({ parts }: { parts: Parts }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const { inputsOf, outputsOf } = useIoUnits(parts);
  return (
    <Card title={t("ips.io")}>
      <div className="ips-ch-wrap">
        <table className="lan-tbl ips-ch">
          <colgroup>
            <col style={{ width: 72 }} />
            <col />
            <col style={{ width: 110 }} />
            <col style={{ width: 110 }} />
            <col style={{ width: 140 }} />
          </colgroup>
          <thead>
            <tr>
              <th className="ips-no">{t("ips.col.channel")}</th>
              <th>{t("ips.col.name")}</th>
              <th>{t("ips.inputs")}</th>
              <th>{t("ips.col.outputs")}</th>
              <th className="ips-st">{t("ips.col.state")}</th>
            </tr>
          </thead>
          <tbody>
            {parts.channels.map((c) => (
              <tr
                key={c.uid}
                className={c.properties["enabled"] === false ? "off" : ""}
                onClick={() => go({ app: "hw", node: c.uid, tab: "gen" }, { link: true })}
              >
                <td className="ips-no">{channelNo(c) || "—"}</td>
                <LinkCell unit={c} />
                <td>{inputsOf(c) ?? "…"}</td>
                <td>{outputsOf(c) ?? "…"}</td>
                <td className="ips-st">
                  <Signal unit={c} on={c.properties["enabled"] !== false} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub" style={{ marginBlockStart: 6 }}>
        {t("ips.ioNote")}
      </p>
    </Card>
  );
}
