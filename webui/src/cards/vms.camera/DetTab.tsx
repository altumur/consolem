import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { usePending } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { canDelete } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { AddDialog, kindsUnder } from "../../form/AddDialog";
import { EditSections } from "../../form/EditSections";
import { asFields, type FieldSchema } from "../../form/schema";
import { useSchemaSections } from "../../form/schemaSections";
import { UnitBadge } from "../../form/UnitBadge";
import { DeleteDialog } from "../../tree/DeleteDialog";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { ModeLine } from "./ModeLine";
import { useCameraParts, useChildren } from "./useChildren";

const PAGE = 10;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Вкладка «Детекторы»: список и встроенный детектор движения. */
export function DetTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const system = useSystem();
  const go = useNav((s) => s.go);
  const [adding, setAdding] = useState(false);
  const detectors = useCameraParts(unit.uid)?.detectors;
  const driver = useSchemaSections(unit, schema, "tab.camera.det");
  const canAdd = kindsUnder(system, unit.kind).some((k) => system.kinds.get(k)?.implements?.includes("vms.detector/1"));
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
            actions: canAdd && (
              <Button small onClick={() => setAdding(true)}>
                <Icon name="plus" />
                {t("cam.det.add")}
              </Button>
            ),
            body: detectors.length ? <DetectorList camera={unit} detectors={detectors} /> : <Empty />,
          },
          ...driver,
        ]}
      />
      {adding && (
        <AddDialog
          parent={unit}
          only="vms.detector/1"
          onClose={() => setAdding(false)}
          onCreated={({ uid }) => go({ app: "hw", node: uid, tab: "gen" }, { link: true })}
        />
      )}
    </>
  );
}

function Empty() {
  const t = useT();
  const { apps } = useSystem();
  const go = useNav((s) => s.go);
  return (
    <>
      <p className="sub">{t("cam.det.empty")}</p>
      <p className="sub">
        {t("cam.det.hint")}{" "}
        {apps.some((a) => a.id === "rules") && (
          <button type="button" className="lk" onClick={() => go({ app: "rules" }, { link: true })}>
            {t("cam.det.openRules")}
          </button>
        )}
      </p>
    </>
  );
}

function DetectorList({ camera, detectors }: { camera: Unit; detectors: Unit[] }) {
  const t = useT();
  const typeText = useDetectorType(camera);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [removing, setRemoving] = useState<Unit | null>(null);
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const found = detectors.filter((d) => {
    const text = `${d.name} ${typeText(d)}`.toLocaleLowerCase();
    return words.every((w) => text.includes(w));
  });
  const last = Math.max(0, Math.ceil(found.length / PAGE) - 1);
  const at = Math.min(page, last);
  const shown = found.slice(at * PAGE, (at + 1) * PAGE);
  return (
    <>
      <div className="sq lst-sq">
        <span className="sq-lead">
          <Icon name="search" />
        </span>
        <input
          type="text"
          value={query}
          placeholder={t("cam.det.search")}
          aria-label={t("cam.det.search")}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button type="button" className="sq-clear" aria-label={t("common.clear")} onClick={() => setQuery("")}>
            <Icon name="x" />
          </button>
        )}
      </div>
      <div className="pg-rows">
        {shown.length ? (
          shown.map((d) => <DetectorRow key={d.uid} detector={d} type={typeText(d)} onRemove={() => setRemoving(d)} />)
        ) : (
          <p className="sub">{t("common.nothing")}</p>
        )}
      </div>
      {found.length > 0 && (
        <div className="tfoot">
          <span className="sub">
            {t("pager.shown", { from: at * PAGE + 1, to: at * PAGE + shown.length, total: found.length })}
          </span>
          <span className="tfoot-gap" />
          {last > 0 && (
            <div className="pg">
              <button
                type="button"
                className="pg-b"
                disabled={!at}
                aria-label={t("pager.prev")}
                onClick={() => setPage(at - 1)}
              >
                <Icon name="chevron-left" />
              </button>
              <button
                type="button"
                className="pg-b"
                disabled={at === last}
                aria-label={t("pager.next")}
                onClick={() => setPage(at + 1)}
              >
                <Icon name="chevron-right" />
              </button>
            </div>
          )}
        </div>
      )}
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
  return (
    <>
      <div className="it" onClick={() => open(detector.uid)}>
        <span>
          <Icon name="scan-eye" />
        </span>
        <span>
          <button
            type="button"
            className="pf-nm"
            onClick={(e) => {
              e.stopPropagation();
              open(detector.uid);
            }}
          >
            {detector.name}
          </button>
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
  const text = useText();
  const { kinds } = useSystem();
  const subs = useChildren(uid) ?? [];
  if (!subs.length) return null;
  const type = ({ kind, properties }: Unit) => {
    const code = properties["subdetectorKind"];
    if (typeof code !== "string") return "";
    return text(asFields(kinds.get(kind)?.schema).properties?.["subdetectorKind"]?.["x-enum-labels"]?.[code]) || code;
  };
  return (
    <div className="dw-csub">
      {subs.map((s) => (
        <button key={s.uid} type="button" className="dw-csub-r" onClick={() => onOpen(s.uid)}>
          <span>{s.name}</span>
          <small>{[type(s), s.properties["enabled"] === false && t("common.off")].filter(Boolean).join(" · ")}</small>
        </button>
      ))}
    </div>
  );
}

/** Вид детектора словами; вид вне перечня называет аналитика или шаблон камеры. */
function useDetectorType(camera: Unit) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  return ({ kind, properties }: Unit): string => {
    const fields = asFields(kinds.get(kind)?.schema).properties;
    const label = (name: string) => {
      const code = properties[name];
      return typeof code === "string" ? text(fields?.[name]?.["x-enum-labels"]?.[code]) || code : "";
    };
    if (properties["detectorKind"] !== "other") return label("detectorKind");
    const options = camera.properties["detectorOptions"];
    const option: unknown = Array.isArray(options)
      ? options.find((o: unknown) => isRecord(o) && o["template"] === properties["template"])
      : null;
    const byTemplate = isRecord(option) && typeof option["name"] === "string" ? option["name"] : "";
    return label("analyticsKind") || byTemplate || t("cam.det.other");
  };
}

function useZoneText() {
  const t = useT();
  const { kinds } = useSystem();
  return ({ kind, properties }: Unit): string => {
    if (!asFields(kinds.get(kind)?.schema).properties?.["zone"]) return "";
    const { zone } = properties;
    const line = isRecord(zone) && zone["shape"] === "line";
    if (line) return t("cam.det.line");
    if (properties["detectorKind"] === "linecross") return t("cam.det.noLine");
    return t(zone ? "cam.det.area" : "cam.det.whole");
  };
}
