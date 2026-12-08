import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { useNames } from "../RefField";
import { Button } from "../../ui/Button";
import { edgeState, replicationOf, statusOf, type FrameSkip } from "./edge";
import { EdgeChip } from "./EdgeChip";

const GB = 1024 ** 3;
const TB = 1024; // в ГБ
// Основной поток около 4 Мбит/с
const GB_PER_DAY = 43;

interface Props {
  edge: Unit;
  /** Камера, о которой речь; нет — само устройство хранилища */
  camera?: Unit;
  /** Хранилище — диск регистратора */
  onRecorder: boolean;
  /** Сколько камер пишет на это хранилище; ещё не известно — undefined */
  cameras: number | undefined;
  /** Сколько правил забирают записи */
  rules: number;
}
/** Встроенное хранилище: карта памяти камеры или диск регистратора. */
export function EdgeStorage({ edge, camera, onRecorder, cameras, rules }: Props) {
  const t = useT();
  const intl = useIntl();
  const go = useNav((s) => s.go);
  const { sizeBytes } = edge.properties;
  const { all, archiveId, excluded: out, frameSkip } = replicationOf(edge.properties["replication"]);
  const shared = onRecorder ? camera : undefined;
  const excluded = shared !== undefined && all && out.includes(shared.uid);
  const pulls = all && !excluded;
  const owner = edge.parentId ?? "";
  const names = useNames([owner, archiveId ?? ""].filter(Boolean));
  const to = names.get(archiveId ?? "");
  const size = typeof sizeBytes === "number" && sizeBytes > 0 ? sizeBytes / GB : null;
  const mode = excluded
    ? t("rec.edge.excluded")
    : pulls
      ? t("rec.edge.all")
      : rules
        ? t("rec.edge.byRules", { n: rules })
        : t("rec.edge.none");
  const days = size !== null && cameras !== undefined ? size / (GB_PER_DAY * Math.max(1, cameras)) : null;
  const about = useAbout({ place: onRecorder ? "recorder" : "card", pulls, to, rules, frameSkip, days });
  return (
    <>
      <div className="mx">
        <Tile label={t("rec.edge.size")}>
          {size === null
            ? "—"
            : size % TB === 0
              ? t("stor.tb", { n: intl.formatNumber(size / TB) })
              : t("rec.edge.gb", { n: intl.formatNumber(size, { maximumFractionDigits: 0 }) })}
        </Tile>
        <Tile label={t("rec.edge.replication")}>{mode}</Tile>
        <Tile label={t("rec.edge.to")} className="er-ell">
          {(pulls && to) || "—"}
        </Tile>
        <Tile label={t("rec.edge.now")}>
          <EdgeChip state={excluded ? null : edgeState(statusOf(edge, shared?.uid), rules)} />
        </Tile>
      </div>
      <p className="sub" style={{ marginBlockStart: 10 }}>
        {shared ? (
          <>
            {t("rec.edge.onRecorder")}{" "}
            <button type="button" className="lk" onClick={() => go({ app: "hw", node: owner }, { link: true })}>
              {names.get(owner) ?? "…"}
            </button>
            . {t("rec.edge.recorderAll")}
          </>
        ) : (
          t(onRecorder ? "rec.edge.disk" : "rec.edge.card")
        )}{" "}
        {!excluded && about}
      </p>
      <Button small onClick={() => go({ app: "hw", node: edge.uid, tab: "rep" }, { link: true })}>
        {t("rec.edge.open")}
      </Button>
    </>
  );
}

interface About {
  place: "recorder" | "card";
  pulls: boolean;
  to: string | undefined;
  rules: number;
  frameSkip: FrameSkip;
  /** На сколько дней хватает места */
  days: number | null;
}
/** Что произойдёт с записями: одной фразой. */
function useAbout({ place, pulls, to, rules, frameSkip, days }: About): string {
  const t = useT();
  const intl = useIntl();
  if (!pulls && !rules) return t(`rec.edge.aboutNone.${place}`);
  const digits = days !== null && days < 10 ? 1 : 0;
  const frames =
    frameSkip === "none" || frameSkip === "keyframes"
      ? t("edge.frames.keyframes")
      : t("edge.frames.every", { n: frameSkip });
  return [
    pulls
      ? t(`rec.edge.aboutAll.${place}`, { name: to ? `«${to}»` : t("rec.edge.noTarget") })
      : t(`rec.edge.aboutRules.${place}`, { n: rules }),
    frameSkip !== "none" && t("edge.frames.label", { what: frames.toLocaleLowerCase(intl.locale) }),
    pulls && t("rec.edge.late"),
    days !== null &&
      t("rec.edge.keep", {
        days:
          days < 1
            ? t("rec.edge.lessDay")
            : t("rec.edge.days", {
                n: intl.formatNumber(days, { maximumFractionDigits: digits, minimumFractionDigits: digits }),
              }),
      }),
  ]
    .filter(Boolean)
    .join(" ");
}

function Tile({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className="mc">
      <span>{label}</span>
      <b className={className} title={className && typeof children === "string" ? children : undefined}>
        {children}
      </b>
    </div>
  );
}
