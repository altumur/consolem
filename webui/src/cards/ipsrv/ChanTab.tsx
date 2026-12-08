import { useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { hasAbility } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { ChildRows } from "../../form/ChildList";
import { isOn } from "../../form/enabled";
import { Sections, type Section } from "../../ui/Sections";
import { Inputs, useInputCount } from "./Inputs";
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
  const own =
    hasAbility(system, "sensor", "create") && system.kinds.get("sensor")?.createParents?.includes(unit.kind) === true;
  const rest = [...audio, ...(own ? [] : sensors), ...relays];
  const inputs = useInputCount(unit, sensors);
  const on = useDrafts((s) => cameras.filter((c) => isOn(c, s.drafts[c.uid])).length);
  const count = (n: number) => <span className="sub">{n}</span>;
  const items: (Section | false)[] = [
    cameras.length > 0 && {
      id: "vch",
      title: t("ips.video"),
      sum: t("ips.sum.on", { n: on, total: cameras.length }),
      mark: count(cameras.length),
      body: <VideoTable cameras={cameras} />,
    },
    channels.length > 0 && { id: "io", title: t("ips.io"), body: <IoChannels parts={parts} /> },
    own && {
      id: "ins",
      title: t("ips.inputs"),
      sum: String(inputs),
      mark: count(inputs),
      body: <Inputs unit={unit} sensors={sensors} />,
    },
    rest.length > 0 && {
      id: "rest",
      title: t(own ? "ips.rest" : "ips.restAll"),
      body: <ChildRows list={rest} empty="" />,
    },
  ];
  const shown = items.filter((x) => x !== false);
  return (
    <>
      <ModeLine unit={unit} cameras={cameras} />
      {shown.length ? <Sections page="ipsrv.chan" items={shown} /> : <div className="nt">{t("ips.noParts")}</div>}
    </>
  );
}

function IoChannels({ parts }: { parts: Parts }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const { inputsOf, outputsOf } = useIoUnits(parts);
  return (
    <>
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
    </>
  );
}
