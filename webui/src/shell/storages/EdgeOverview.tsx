import { useState } from "react";
import { useIntl } from "react-intl";
import type { Rule, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { useNames } from "../../form/RefField";
import { OVERVIEW, overviewState, replicationOf, statusOf, type Overview } from "../../form/storage/edge";
import { rulePlace } from "../../form/storage/rulePlace";
import { useSizeText } from "../../form/storage/size";
import { useDuration } from "../../form/storage/useDuration";
import { useEdges, type EdgeDevice } from "../../form/storage/useEdgeDevices";
import { usePullRules } from "../../form/storage/usePullRules";
import { str } from "../../form/storage/volume";
import { Icon } from "../../ui/Icon";
import { matches } from "../../ui/pages";
import { Pager } from "../../ui/Pager";
import { SearchBox } from "../../ui/SearchBox";
import { usePages } from "../../ui/usePages";
import { EdgeFacets, type EdgeFilter } from "./EdgeFacets";

export interface EdgeLine {
  device: EdgeDevice;
  camera: Unit;
  rules: readonly Rule[];
  state: Overview;
  rep: "all" | "rules" | "off";
  server: string;
}
const CLASSES: Record<Overview, string> = {
  lost: "lost",
  wait: "wait",
  run: "run",
  plan: "plan",
  ok: "ok",
  out: "off",
  off: "off",
};
const isBad = (state: Overview) => state === "lost" || state === "wait";

/** Встроенные хранилища домена или сервера: строка — камера, проблемы наверху. */
export function EdgeOverview({ place }: { place: Unit }) {
  const t = useT();
  const system = useSystem();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<EdgeFilter>({});
  const onServer = isOf(system, place.kind, "vms.server/1");
  const { list, ready, error, retry } = useEdges(
    onServer ? (place.domainId ?? null) : place.uid,
    onServer ? place.uid : null,
  );
  const rulesOf = usePullRules(list);
  const servers = useNames([...new Set(list.map((d) => str(d.owner.properties["serverId"])).filter(Boolean))]);
  const lines = list.flatMap((device) =>
    device.cameras.map((camera): EdgeLine => {
      const { edge, onRecorder, owner } = device;
      const rules = rulesOf.camera(camera.uid);
      const { all, excluded } = replicationOf(edge.properties["replication"]);
      return {
        device,
        camera,
        rules,
        state: overviewState(edge, camera.uid, onRecorder, rules.length),
        rep: all && !(onRecorder && excluded.includes(camera.uid)) ? "all" : rules.length ? "rules" : "off",
        server: servers.get(str(owner.properties["serverId"])) ?? t("eov.noServer"),
      };
    }),
  );
  const found = lines.filter((l) => matches(q, l.camera.name, l.device.owner.name, l.server));
  const shown = found
    .filter(
      (l) =>
        (!filter.state || l.state === filter.state) &&
        (!filter.rep || l.rep === filter.rep) &&
        (!filter.server || l.server === filter.server),
    )
    .toSorted(
      (a, b) =>
        OVERVIEW.indexOf(a.state) - OVERVIEW.indexOf(b.state) ||
        a.camera.name.localeCompare(b.camera.name, undefined, { numeric: true }),
    );
  const pages = usePages(shown);
  const bad = lines.filter((l) => isBad(l.state)).length;
  return (
    <section className="card">
      <div className="ch">{t("edge.list")}</div>
      <div className="cb">
        {error ? (
          <p className="sub">
            {t("eov.failed")}{" "}
            <button type="button" className="lk" onClick={retry}>
              {t("common.retry")}
            </button>
          </p>
        ) : !ready ? (
          <p className="sub">{t("common.loading")}</p>
        ) : !lines.length ? (
          <p className="sub">{t("eov.none")}</p>
        ) : (
          <>
            <p className="sub eo-nt">
              {t("eov.intro")} {bad ? <b className="eo-bad">{t("eov.bad", { n: bad })}</b> : t("eov.good")}
            </p>
            <SearchBox
              value={q}
              placeholder={t("eov.search")}
              onChange={(v) => {
                setQ(v);
                pages.setPage(1);
              }}
            />
            <EdgeFacets lines={found} filter={filter} shown={shown.length} total={lines.length} onChange={setFilter} />
            <details className="eo-legend">
              <summary>{t("eov.legend")}</summary>
              <dl>
                {OVERVIEW.filter((s) => lines.some((l) => l.state === s)).map((s) => (
                  <div key={s}>
                    <dt>
                      <span className={`er-st ${CLASSES[s]}`}>{t(`eov.state.${s}`)}</span>
                    </dt>
                    <dd>{t(`eov.about.${s}`)}</dd>
                  </div>
                ))}
              </dl>
            </details>
            {shown.length ? (
              <div className="eo-wrap">
                <table className="er-tbl eo-tbl">
                  <colgroup>
                    <col style={{ width: "28%" }} />
                    <col style={{ width: "24%" }} />
                    <col style={{ width: 150 }} />
                    <col />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>{t("edge.gen.camera")}</th>
                      <th>{t("rec.edge.replication")}</th>
                      <th>{t("rec.edge.now")}</th>
                      <th>{t("eov.details")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pages.rows.map((line) => (
                      <Row key={`${line.device.edge.uid}|${line.camera.uid}`} line={line} />
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="sub">{t("common.nothing")}</p>
            )}
            <Pager {...pages} />
            <p className="sub" style={{ marginBlockStart: 10 }}>
              {t("eov.note")}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function Row({ line: { device, camera, rules, state, rep, server } }: { line: EdgeLine }) {
  const t = useT();
  const sizeText = useSizeText();
  const go = useNav((s) => s.go);
  const { edge, owner, onRecorder } = device;
  const { archiveId } = replicationOf(edge.properties["replication"]);
  const to = useNames(archiveId === null ? [] : [archiveId]).get(archiveId ?? "") ?? "—";
  const size = edge.properties["sizeBytes"];
  return (
    <tr className={isBad(state) ? "eo-row bad" : "eo-row"}>
      <td>
        <button
          type="button"
          className="er-dev er-go"
          title={t("eov.open")}
          onClick={() => go({ app: "hw", node: edge.uid, tab: "rep" }, { link: true })}
        >
          <span style={{ display: "flex", flex: "none" }}>
            <Icon name="cctv" />
          </span>
          <span className="er-nm">
            <b>{camera.name}</b>
            <small>
              {server} ·{" "}
              {onRecorder
                ? t("eov.recorder", { name: owner.name })
                : `${t("edge.card")}${size === undefined ? "" : ` ${sizeText(size)}`}`}
            </small>
          </span>
        </button>
      </td>
      <td className="eo-wr">
        {rep === "all" ? (
          <>
            {t("rec.edge.all")}
            <span className="eo-sub eo-rl">{t("eov.to", { name: to })}</span>
          </>
        ) : rep === "rules" ? (
          <>
            {t("rec.edge.byRules", { n: rules.length })}
            <span className="eo-sub eo-rl">
              {rules.map((rule) => (
                <button
                  key={rule.id}
                  type="button"
                  className="lk"
                  onClick={() => go(rulePlace(rule.id), { link: true })}
                >
                  {rule.name}
                </button>
              ))}
            </span>
          </>
        ) : (
          <span className="sub">{t("rec.edge.none")}</span>
        )}
      </td>
      <td>
        <span className={`er-st ${CLASSES[state]}`} title={t(`eov.about.${state}`)}>
          {t(`eov.state.${state}`)}
        </span>
      </td>
      <td className="eo-wr">
        <Details device={device} camera={camera} state={state} rep={rep} />
      </td>
    </tr>
  );
}

function Details({ device, camera, state, rep }: Pick<EdgeLine, "device" | "camera" | "state" | "rep">) {
  const t = useT();
  const intl = useIntl();
  const duration = useDuration();
  const { edge, onRecorder } = device;
  const by = onRecorder ? "recorder" : "camera";
  const time = (at: string) => intl.formatDate(at, { dateStyle: "short", timeStyle: "short" });
  const status = statusOf(edge, onRecorder ? camera.uid : undefined);
  const lost = status?.gaps.find((g) => g.result === "lost");
  if (state === "lost" && lost)
    return (
      <>
        <span className="eo-bad">
          {t("eov.lost", {
            from: time(lost.from),
            time: duration((Date.parse(lost.to) - Date.parse(lost.from)) / 1000),
          })}
        </span>{" "}
        <span className="eo-sub">{t(`eov.lost.${by}`)}</span>
      </>
    );
  if (state === "wait")
    return (
      <>
        <span className="eo-bad">{t(`eov.wait.${by}`)}</span> <span className="eo-sub">{t("eov.wait.later")}</span>
      </>
    );
  if (state === "out") return <span className="eo-sub">{t("eov.out")}</span>;
  if (state === "off" || !status) return <span className="eo-sub">{t("eov.off")}</span>;
  const next = status.nextTransferAt
    ? time(status.nextTransferAt)
    : rep === "off"
      ? "—"
      : t(rep === "all" ? "edge.status.always" : "edge.status.byRule");
  return (
    <>
      {t("eov.last", { time: status.lastTransferAt ? time(status.lastTransferAt) : "—" })}{" "}
      <span className="eo-sub">{t("eov.next", { time: next })}</span>
    </>
  );
}
