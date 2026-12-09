import type { useT } from "../../core/i18n/I18n";

/** Допуск показания: от и до. */
export interface Range {
  min: number;
  max: number;
}
export const DIMENSIONS = ["temperature", "humidity"] as const;
export type Dimension = (typeof DIMENSIONS)[number];
type ChannelRange = { channel: number } & { [D in Dimension]?: Range };

export const asRanges = (v: unknown): ChannelRange[] => (Array.isArray(v) ? (v as ChannelRange[]) : []);

/** Что набрано в полях «от» и «до». */
export interface Typed {
  min: string;
  max: string;
}
/** Чем плоха пара; null — годится. Оба поля пустые — допуска нет. */
export function rangeError({ min, max }: Typed, limits: Range): "both" | "limits" | "order" | null {
  if (min === "" && max === "") return null;
  if (min === "" || max === "") return "both";
  const outside = (v: string) => !(Number(v) >= limits.min && Number(v) <= limits.max);
  if (outside(min) || outside(max)) return "limits";
  return Number(min) > Number(max) ? "order" : null;
}

/** Список с новым допуском канала. Канал без допусков в список не входит. */
export function withRange(
  list: readonly ChannelRange[],
  channel: number,
  dimension: Dimension,
  { min, max }: Typed,
): ChannelRange[] {
  const range = min === "" ? undefined : { min: Number(min), max: Number(max) };
  const { temperature: wasT, humidity: wasH, ...rest } = list.find((x) => x.channel === channel) ?? {};
  const temperature = dimension === "temperature" ? range : wasT;
  const humidity = dimension === "humidity" ? range : wasH;
  const own: ChannelRange = { ...rest, channel, ...(temperature && { temperature }), ...(humidity && { humidity }) };
  const others = list.filter((x) => x.channel !== channel);
  const all = own.temperature || own.humidity ? [...others, own] : others;
  return all.toSorted((a, b) => a.channel - b.channel);
}

/** Допуски словами плана: «Канал 1: 10…40 °C, 20…80 %». */
export const rangesText = (value: unknown, t: ReturnType<typeof useT>): string =>
  asRanges(value)
    .map(({ channel, temperature, humidity }) => {
      const span = ({ min, max }: Range) => `${min}…${max}`.replaceAll("-", "−");
      const parts = [temperature && `${span(temperature)} °C`, humidity && `${span(humidity)} %`];
      return t("ips.plan.channel", { n: channel, what: parts.filter(Boolean).join(", ") });
    })
    .join("; ") || t("ips.plan.none");
