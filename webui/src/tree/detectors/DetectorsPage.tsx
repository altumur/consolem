import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Facets, fits, type Facet, type Filter } from "../../form/Facets";
import { optionsOf } from "../../form/detectors/family";
import { openDetectorWizard } from "../../form/detectors/wizard/draft";
import { useNames } from "../../form/RefField";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { DetectorTable, type TableRow } from "./DetectorTable";
import { stateOf, zoneOf, type DetectorRow, type DetectorState, type Scope, type ZoneWord } from "./rows";
import { useDetectors, useTypeText } from "./useDetectors";

const modelOf = ({ owner }: DetectorRow) =>
  [owner?.properties["vendor"], owner?.properties["model"]].filter((x) => typeof x === "string" && x).join(" ");

/** Срез «Детекторы»: детекторы открытого домена, сервера или папки. */
export function DetectorsPage({ scope, fullScreen }: { scope: Scope; fullScreen: ReactNode }) {
  const t = useT();
  const system = useSystem();
  const problemText = useProblemText();
  const { rows, error, retry } = useDetectors(scope);
  const typeText = useTypeText();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>({});
  const servers = useNames([...new Set(rows?.flatMap((r) => r.serverId || []))].slice(0, system.limits.idsMax));
  // «Другой» встроенный: вид называет камера
  const kindOf = (r: DetectorRow | undefined) => {
    if (!r) return "";
    const { detectorKind, template } = r.unit.properties;
    const option = detectorKind === "other" && r.owner && optionsOf(r.owner).find((o) => o.template === template);
    return option ? option.name : typeText(r.unit);
  };
  const byId = new Map(rows?.map((r) => [r.unit.uid, r]));
  const place = (r: DetectorRow | undefined) => (r?.unit.properties["builtin"] === true ? "camera" : "server");
  const model = (r: DetectorRow | undefined) => (r ? modelOf(r) : "");
  const serverName = (uid: string) => servers.get(uid) ?? uid;
  const facets: Facet[] = [
    { id: "kind", label: t("det.list.kinds"), of: (u) => kindOf(byId.get(u.uid)), text: (v) => v },
    {
      id: "place",
      label: t("det.list.place"),
      of: (u) => place(byId.get(u.uid)),
      text: (v) => t(`det.place.${v as "camera" | "server"}`),
    },
    { id: "server", label: t("contents.dim.server"), of: (u) => byId.get(u.uid)?.serverId ?? "", text: serverName },
    { id: "model", label: t("contents.dim.model"), of: (u) => model(byId.get(u.uid)), text: (v) => v },
    { id: "state", label: t("contents.dim.state"), of: stateOf, text: (v) => t(`tree.status.${v as DetectorState}`) },
    { id: "zone", label: t("det.list.zone"), of: zoneOf, text: (v) => t(`det.list.zone.${v as ZoneWord}`) },
  ];
  const found = rows?.filter((r) => matches(q, r.unit.name, kindOf(r), r.owner?.name ?? "", modelOf(r))) ?? [];
  const shown = found
    .filter((r) => fits(r.unit, facets, filter))
    .map((r): TableRow => ({
      ...r,
      kind: kindOf(r),
      place: place(r) === "camera" ? t("det.place.camera") : serverName(r.serverId) || t("det.place.server"),
      builtin: place(r) === "camera",
      zone: t(`det.list.zone.${zoneOf(r.unit)}`),
      state: t(`tree.status.${stateOf(r.unit)}`),
    }));
  const canAdd =
    system.can("createOperation") && [...system.kinds.values()].some((k) => isOf(system, k.kind, "vms.detector/1"));
  const add = canAdd && (
    <Button primary onClick={() => openDetectorWizard(null)}>
      <Icon name="plus" />
      {t("det.list.add")}
    </Button>
  );
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          <h1 className="hd-ti" style={{ marginInlineEnd: "auto" }}>
            {t("tree.slice.det")}
          </h1>
          {add}
          {fullScreen}
        </div>
      </div>
      <div className="sc">
        {error && !rows ? (
          <div className="nt err">
            {problemText(error)}{" "}
            <button type="button" className="lk" onClick={retry}>
              {t("common.retry")}
            </button>
          </div>
        ) : !rows ? (
          <p className="sub">{t("common.loading")}</p>
        ) : !rows.length ? (
          <div className="fl-empty">
            <p>{t("det.list.empty")}</p>
          </div>
        ) : (
          <>
            <div className="dl-tools">
              <SearchBox value={q} placeholder={t("det.list.find")} onChange={setQ} />
            </div>
            <Facets list={found.map((r) => r.unit)} facets={facets} filter={filter} onChange={setFilter} />
            <DetectorTable key={`${q}|${JSON.stringify(filter)}`} rows={shown} />
          </>
        )}
      </div>
    </>
  );
}
