import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { isRecord, same } from "../../core/draft/draft";
import { useT } from "../../core/i18n/I18n";
import type { PlanValueProps } from "../../core/kinds/card";
import { schedulesQuery } from "../../core/schedules";
import { useNames } from "../../form/RefField";
import { look, type Caption } from "./frame/caption";
import { asPort } from "./ptz/usePorts";
import { readTours } from "./ptz/tours";
import { trackingOf } from "./ptz/tracking";
import { useTourText } from "./ptz/useTourText";
import { useChildren } from "./useChildren";

const records = (v: unknown) => (Array.isArray(v) ? v.filter(isRecord) : []);

/** Расписание записи — имя. */
export function ScheduleValue({ value }: PlanValueProps) {
  const { data } = useQuery(schedulesQuery);
  return typeof value === "string" && value ? (data?.find((s) => s.id === value)?.name ?? value) : "—";
}

/** Туры PTZ: было — сколько, станет — что изменилось. */
export function ToursValue({ value, was }: PlanValueProps) {
  const t = useT();
  const { time } = useTourText();
  const now = readTours(value);
  if (!was) return t("cam.plan.tours", { n: now.length });
  const before = readTours(was.value);
  const bare = (tour: (typeof now)[number]) => ({ ...tour, idleStartSec: null });
  const idle = (list: typeof now) => {
    const tour = list.find((x) => x.idleStartSec !== undefined);
    return tour ? t("cam.plan.tour.after", { name: tour.name, time: time(tour.idleStartSec ?? 0) }) : "—";
  };
  return [
    ...now.flatMap((tour) => {
      const old = before.find((x) => x.id === tour.id);
      if (!old) return t("cam.plan.tour.add", { name: tour.name });
      if (same(bare(old), bare(tour))) return [];
      return old.name === tour.name
        ? t("cam.plan.tour.edit", { name: old.name })
        : t("cam.plan.tour.rename", { name: old.name, now: tour.name });
    }),
    ...before
      .filter((x) => !now.some((tour) => tour.id === x.id))
      .map((tour) => t("cam.plan.tour.del", { name: tour.name })),
    ...(idle(before) === idle(now) ? [] : [t("cam.plan.tour.idle", { what: idle(now) })]),
  ].join("; ");
}

/** Слежение Tag&Track Pro. */
export function TrackValue({ value, was }: PlanValueProps) {
  const t = useT();
  const now = trackingOf(value);
  const before = trackingOf(was?.value);
  const names = useNames([...now.overviews, ...before.overviews].map((o) => o.uid));
  const mode = t(`cam.track.${now.mode}`);
  if (!was) return value ? t("cam.plan.track", { mode, n: now.overviews.length }) : t("cam.plan.track.none");
  return (
    [
      before.mode !== now.mode && t("cam.plan.track.mode", { mode }),
      before.objectTimeSec !== now.objectTimeSec && t("cam.plan.track.time", { n: now.objectTimeSec }),
      ...now.overviews.map((o) => {
        const old = before.overviews.find((x) => x.uid === o.uid);
        const at = { name: names.get(o.uid) ?? o.uid, n: o.points.length };
        if (!old) return t("cam.plan.track.bind", at);
        return same(old, o) ? "" : t("cam.plan.track.points", at);
      }),
      ...before.overviews
        .filter((x) => !now.overviews.some((o) => o.uid === x.uid))
        .map((x) => t("cam.plan.track.unbind", { name: names.get(x.uid) ?? x.uid })),
    ]
      .filter(Boolean)
      .join(" ") || "—"
  );
}

const CAPTION_KEYS = [
  "text",
  "font",
  "style",
  "underline",
  "strikeout",
  "height",
  "color",
  "outline",
  "outlineColor",
  "outlineW",
  "bg",
  "bgColor",
  "bgClear",
  "pos",
] as const;
/** Надписи на кадре. */
export function CaptionsValue({ value, was }: PlanValueProps) {
  const t = useT();
  const now = records(value);
  if (!was) return t("cam.text.sum", { n: now.length });
  const before = records(was.value);
  const word = (of: Caption, key: (typeof CAPTION_KEYS)[number]): string => {
    const v = look(of);
    const own = v[key];
    const percent = (x: number) => `${Math.round(x * 100)} %`;
    if (key === "text") return `«${v.text}»`;
    if (key === "height") return percent(v.height);
    if (key === "bgClear") return `${v.bgClear} %`;
    if (key === "outlineW") return t("cam.text.pt", { n: v.outlineW });
    if (key === "pos") return t("cam.plan.text.at", { x: percent(v.pos[0]), y: percent(v.pos[1]) });
    if (key === "style") {
      const style = (["normal", "bold", "italic", "bold-italic"] as const).find((s) => s === v.style);
      return style ? t(`cam.text.style.${style}`).toLowerCase() : v.style;
    }
    return typeof own === "boolean" ? t(own ? "plan.on" : "plan.off") : String(own);
  };
  return [
    ...now.flatMap((a) => {
      const old = before.find((x) => x["id"] === a["id"]);
      if (!old) return t("cam.plan.text.add", { name: look(a).text });
      const changes = CAPTION_KEYS.filter((k) => word(old, k) !== word(a, k)).map(
        (k) => `${t(`cam.plan.text.${k}`)} — ${word(old, k)} → ${word(a, k)}`,
      );
      return changes.length ? `«${look(old).text}»: ${changes.join(", ")}` : [];
    }),
    ...before
      .filter((x) => !now.some((a) => a["id"] === x["id"]))
      .map((x) => t("cam.plan.text.del", { name: look(x).text })),
  ].join("; ");
}

/** Круг объектива: «Основной»: центр 0,50 × 0,50, радиус 0,27. */
export function CirclesValue({ unit, value }: PlanValueProps) {
  const t = useT();
  const intl = useIntl();
  const streams = useChildren(unit.uid);
  const list = records(value);
  const num = (v: unknown) => intl.formatNumber(Number(v), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    list
      .map(({ streamId, x, y, r }) => {
        const name = streams?.find((s) => s.properties["streamId"] === streamId)?.name ?? String(streamId);
        return t("cam.plan.circle", { name, x: num(x), y: num(y), r: num(r) });
      })
      .join("; ") || t("cam.plan.circle.none")
  );
}

/** Порт телеметрии. */
export function PortValue({ value }: PlanValueProps) {
  const t = useT();
  const port = asPort(value);
  const name = useNames(port ? [port.unitId] : []).get(port?.unitId ?? "");
  return port ? [name, port.port].filter(Boolean).join(" · ") : t("cam.plan.noPort");
}
