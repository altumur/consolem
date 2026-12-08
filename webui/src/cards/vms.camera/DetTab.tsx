import { useState } from "react";
import { useTypeText } from "../../form/detectors/useTypeText";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { usePending } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useKeptQuery } from "../../core/kept";
import { canDelete } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { openDetectorWizard } from "../../form/detectors/wizard/draft";
import { takesDetectors } from "../../form/detectors/wizard/usePlan";
import { EditSections } from "../../form/EditSections";
import { type FieldSchema } from "../../form/schema";
import { subColor } from "../../form/detectors/shapes";
import { pagePlace } from "../../core/nav/rulesPage";
import { matches } from "../../ui/pages";
import { Pager } from "../../ui/Pager";
import { SearchBox } from "../../ui/SearchBox";
import { usePages } from "../../ui/usePages";
import { useCameraSections } from "./useCameraSections";
import { UnitBadge } from "../../form/UnitBadge";
import { DeleteDialog } from "../../tree/DeleteDialog";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Icon } from "../../ui/Icon";
import { ModeLine } from "./ModeLine";
import { useCameraParts, useChildList, useChildren } from "./useChildren";
import { useDetectorType, useZoneText } from "./useDetectorWords";

/** Вкладка «Детекторы»: список и встроенный детектор движения. */
export function DetTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const system = useSystem();
  const detectors = useCameraParts(unit.uid)?.detectors;
  const driver = useCameraSections(unit, schema, "det");
  if (!detectors) return null;
  return (
    <>
      <ModeLine unit={unit} schema={schema} tab="det" />
      <EditSections
        unit={unit}
        page="camera.det"
        items={[
          {
            id: "list",
            title: t("cam.det.list"),
            plain: true,
            body: (
              <Card
                title={t("cam.det.list")}
                mark={
                  takesDetectors(system, unit.kind) && (
                    <Button small onClick={() => openDetectorWizard({ uid: unit.uid, name: unit.name })}>
                      <Icon name="plus" />
                      {t("cam.det.add")}
                    </Button>
                  )
                }
              >
                {detectors.length ? <DetectorList camera={unit} detectors={detectors} /> : <Empty unit={unit} />}
              </Card>
            ),
          },
          ...driver,
        ]}
      />
    </>
  );
}

function Empty({ unit }: { unit: Unit }) {
  const t = useT();
  const { apps, can } = useSystem();
  const go = useNav((s) => s.go);
  return (
    <>
      <p className="sub">{t("cam.det.empty")}</p>
      <p className="sub">
        {t("cam.det.hint")}{" "}
        {apps.some((a) => a.id === "rules") ? (
          <>
            <button type="button" className="lk" onClick={() => go({ app: "rules" }, { link: true })}>
              {t("cam.det.inRules")}
            </button>
            .{" "}
            {can("createRule") && (
              <button
                type="button"
                className="lk lk-act"
                onClick={() =>
                  go(pagePlace({ type: "new", start: "event", from: "motion", unit: unit.uid }), { link: true })
                }
              >
                {t("cam.det.newRule")}
              </button>
            )}
          </>
        ) : (
          `${t("cam.det.inRules")}.`
        )}
      </p>
    </>
  );
}

function DetectorList({ camera, detectors }: { camera: Unit; detectors: Unit[] }) {
  const t = useT();
  const typeText = useDetectorType(camera);
  const name = `det:${camera.uid}`;
  const [query, setQuery] = useKeptQuery(name);
  const [removing, setRemoving] = useState<Unit | null>(null);
  const found = detectors.filter((d) => matches(query, d.name, typeText(d)));
  const pages = usePages(found, name);
  return (
    <>
      <SearchBox
        value={query}
        placeholder={t("cam.det.search")}
        onChange={(q) => {
          setQuery(q);
          pages.setPage(1);
        }}
      />
      <div className="pg-rows">
        {pages.rows.length ? (
          pages.rows.map((d) => (
            <DetectorRow key={d.uid} detector={d} type={typeText(d)} onRemove={() => setRemoving(d)} />
          ))
        ) : (
          <p className="sub">{t("common.nothing")}</p>
        )}
      </div>
      <Pager {...pages} noun={t("cam.det.noun", { n: found.length })} />
      {removing && <DeleteDialog ids={[removing.uid]} onClose={() => setRemoving(null)} />}
    </>
  );
}

function DetectorRow({ detector, type, onRemove }: { detector: Unit; type: string; onRemove: () => void }) {
  const t = useT();
  const system = useSystem();
  const go = useNav((s) => s.go);
  const pending = usePending(detector.uid);
  const zone = useZoneText()(detector);
  const open = (uid: string) => go({ app: "hw", node: uid, tab: "gen" }, { link: true });
  const about = [type, t(detector.properties["builtin"] === true ? "cam.det.builtin" : "cam.det.server"), zone];
  const subs = useChildList(detector.hasChildren === true ? detector.uid : null).length;
  if (subs) about.push(t("cam.det.subs", { n: subs }));
  return (
    <>
      <div className="it" data-unit={detector.uid} onClick={() => open(detector.uid)}>
        <span>
          <span className="ici ici-det">
            <Icon name="scan-eye" />
          </span>
        </span>
        <span>
          <span role="link" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && open(detector.uid)}>
            {detector.name}
          </span>
          <small>{about.filter(Boolean).join(" · ")}</small>
        </span>
        {pending ? (
          <span className="bd off">{t("cam.det.removing")}</span>
        ) : (
          <>
            <UnitBadge unit={detector} />
            {canDelete(system, detector.kind) && (
              <Button
                small
                className="det-row-del"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
                }}
              >
                {t("cam.det.remove")}
              </Button>
            )}
          </>
        )}
      </div>
      {detector.hasChildren === true && <Subdetectors uid={detector.uid} onOpen={open} />}
    </>
  );
}

function Subdetectors({ uid, onOpen }: { uid: string; onOpen: (uid: string) => void }) {
  const t = useT();
  const typeText = useTypeText();
  const subs = useChildren(uid) ?? [];
  if (!subs.length) return null;
  return (
    <div className="dw-csub">
      {subs.map((s, i) => (
        <button key={s.uid} type="button" className="dw-csub-r" onClick={() => onOpen(s.uid)}>
          <i className="dw-tdot" style={{ background: subColor(i) }} />
          <span>{s.name}</span>
          <small>
            {[typeText(s, "subdetectorKind"), s.properties["enabled"] === false && t("common.off")]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </button>
      ))}
    </div>
  );
}
