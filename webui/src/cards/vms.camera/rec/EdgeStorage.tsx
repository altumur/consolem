import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useIntl } from "react-intl";
import { useT } from "../../../core/i18n/I18n";
import { useNames } from "../../../form/RefField";
import { Button } from "../../../ui/Button";

const GB = 1024 ** 3;
const STATES = { off: "off", waiting: "wait", planned: "plan", running: "run", ok: "ok" } as const;
const isState = (s: unknown): s is keyof typeof STATES => typeof s === "string" && s in STATES;

interface Replication {
  mode?: string;
  archiveId?: string | null;
  excludedCameras?: string[];
}
interface Status {
  state?: string;
  cameras?: { cameraId: string; state?: string }[];
}

interface Props {
  unit: Unit;
  edge: Unit;
  /** Сколько правил забирают записи */
  rules: number;
  onOpen: () => void;
}
/** Встроенное хранилище: карта памяти камеры или диск регистратора. */
export function EdgeStorage({ unit, edge, rules, onOpen }: Props) {
  const t = useT();
  const intl = useIntl();
  const { sizeBytes } = edge.properties;
  const replication = (edge.properties["replication"] ?? {}) as Replication;
  const status = (edge.status?.observed?.["replicationStatus"] ?? {}) as Status;
  const onRecorder = edge.parentId !== unit.uid;
  const excluded = onRecorder && replication.excludedCameras?.includes(unit.uid) === true;
  const pulls = replication.mode === "all" && !excluded;
  const names = useNames([edge.parentId, replication.archiveId].filter((x): x is string => typeof x === "string"));
  const to = names.get(replication.archiveId ?? "") ?? "—";
  const state = (onRecorder ? status.cameras?.find((c) => c.cameraId === unit.uid)?.state : undefined) ?? status.state;
  const mode = excluded
    ? t("rec.edge.excluded")
    : pulls
      ? t("rec.edge.all")
      : rules
        ? t("rec.edge.byRules", { n: rules })
        : t("rec.edge.none");
  const about = pulls
    ? t("rec.edge.aboutAll", { name: to })
    : excluded
      ? ""
      : rules
        ? t("rec.edge.aboutRules", { n: rules })
        : t("rec.edge.aboutNone");
  return (
    <>
      <div className="mx" style={{ marginBlockStart: 12 }}>
        <Tile label={t("rec.edge.size")}>
          {typeof sizeBytes === "number"
            ? t("rec.edge.gb", { n: intl.formatNumber(sizeBytes / GB, { maximumFractionDigits: 0 }) })
            : "—"}
        </Tile>
        <Tile label={t("rec.edge.replication")}>{mode}</Tile>
        <Tile label={t("rec.edge.to")}>{pulls ? to : "—"}</Tile>
        <Tile label={t("rec.edge.now")}>
          {isState(state) && !excluded ? (
            <span className={`er-st ${STATES[state]}`}>{t(`rec.edge.state.${state}`)}</span>
          ) : (
            "—"
          )}
        </Tile>
      </div>
      <p className="sub" style={{ marginBlockStart: 10 }}>
        {onRecorder ? t("rec.edge.recorder", { name: names.get(edge.parentId ?? "") ?? "" }) : t("rec.edge.card")}{" "}
        {about}
      </p>
      <Button small onClick={onOpen}>
        {t("rec.edge.open")}
      </Button>
    </>
  );
}

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mc">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  );
}
