import type { Unit } from "../../../core/api/gen/contract.schemas";
import type { PlanRow } from "../../../core/draft/draft";
import type { ProfileCard } from "../../../core/kinds/card";
import { useDrafts } from "../../../core/draft/drafts";
import { ConfigNote } from "../config/ConfigNote";

type Lines = NonNullable<ProfileCard["planLines"]>;
type T = Parameters<Lines>[2];

// Порядок слов в строке плана
const FIELDS = [
  "name",
  "res",
  "fps",
  "codec",
  "codecProfile",
  "bitrateMode",
  "bitrateKbps",
  "quality",
  "gopFrames",
  "smartCodec",
  "deviceProfile",
  "streamingId",
  "enabled",
  "liveUse",
  "rtspUrl",
] as const;
type Field = (typeof FIELDS)[number];
const isField = (name: string): name is Field => FIELDS.some((f) => f === name);
const keyOf = ({ path }: PlanRow) => path[1] ?? "name";

/** Значение свойства потока словами плана; чужое свойство — null. */
export function streamValueText(name: string, value: unknown, t: T): string | null {
  return isField(name) ? valueText(name, value, t) : null;
}

function valueText(name: Field, value: unknown, t: T): string {
  const v = typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (name === "deviceProfile") return v || t("cam.stream.byDriver");
  if (name === "rtspUrl") return v || t("cam.stream.cameraUrl");
  if (name === "liveUse") return t(value === false ? "common.no" : "common.yes");
  if (name === "enabled") return t(value === false ? "cam.streamPlan.off" : "cam.streamPlan.on");
  if (name === "smartCodec") return t(value === true ? "cam.streamPlan.on" : "cam.streamPlan.off");
  if (!v) return "—";
  const quality = ([1, 2, 3, 4, 5, 6] as const).find((n) => n === Number(v));
  switch (name) {
    case "name":
      return `«${v}»`;
    case "res":
      return v.replace("x", "×");
    case "fps":
      return t("cam.stream.fpsText", { n: Number(v) });
    case "codecProfile":
      return v.replace(/^./, (c) => c.toUpperCase());
    case "bitrateMode":
      return t(v === "cbr" ? "cam.streamPlan.cbr" : "cam.streamPlan.vbr");
    case "bitrateKbps":
      return Number(v) < 1000
        ? t("cam.stream.kbps", { n: Number(v) })
        : t("cam.streamPlan.mbps", { n: Number(v) / 1000 });
    case "quality":
      return quality ? t(`cam.stream.quality.${quality}`) : v;
    case "gopFrames":
      return t("cam.streamPlan.gop", { n: Number(v) });
    default:
      return v;
  }
}

/** Правки потока — одной строкой плана: «к/с, битрейт». */
const planLines: Lines = (_, rows, t) => {
  const fields = FIELDS.filter((name) => rows.some((r) => keyOf(r) === name));
  const known = rows.filter((r) => fields.some((name) => name === keyOf(r)));
  const [first] = known;
  if (!first) return new Map();
  const side = (at: "from" | "to") =>
    fields.map((name) => valueText(name, known.find((r) => keyOf(r) === name)?.[at], t)).join(", ");
  const line = {
    label: fields.map((name) => t(`cam.streamPlan.f.${name}`)).join(", "),
    from: side("from"),
    to: side("to"),
  };
  return new Map(known.map((r) => [r.path[1] ?? "", r === first ? [line] : []]));
};

/** О команде камеры говорит её заметка; правок самой камеры нет — заметка первого потока. */
function StreamNote({ unit }: { unit: Unit }) {
  const all = useDrafts((s) => s.drafts);
  const { uid, parentId } = unit;
  const first = Object.values(all).find((d) => d.base.parentId === parentId)?.base.uid;
  return parentId && !all[parentId] && first === uid ? <ConfigNote uid={parentId} /> : null;
}

/** Поток — внутри карточки камеры: своей вкладки у него нет, слова плана есть. */
export const streamCard: ProfileCard = {
  for: "vms.stream/1",
  tabs: () => [],
  Card: () => null,
  planLines,
  PlanNote: StreamNote,
};
