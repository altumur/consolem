import type { System } from "../core/kinds/system";

type Kinds = System["kinds"];
// Места, записи, детекторы и потоки — не устройства среза «Камеры»
const NOT_DEVICE = [
  "core.domain/1",
  "core.folder/1",
  "vms.server/1",
  "vms.archive/1",
  "vms.volume/1",
  "vms.detector/1",
  "vms.subdetector/1",
  "vms.stream/1",
  "vms.edge/1",
  "vms.acs/1",
];

export interface SliceUnits {
  kinds: string[];
  /** Вид объекта и виды над ним, от домена вниз */
  takes: (kind: string, above: readonly string[]) => boolean;
}

/** Какие объекты срез считает своими; null — срез показывает не объекты одного рода. */
export function sliceUnits(kinds: Kinds, slice: string): SliceUnits | null {
  const all = [...kinds.values()];
  const has = (kind: string, profile: string) => kinds.get(kind)?.implements?.includes(profile) === true;
  const group = (kind: string, code: string) =>
    kinds.get(kind)?.["x-ui-category"]?.some((c) => (c.group as string | undefined) === code) === true;
  const view = (kind: string, code: string) =>
    kinds.get(kind)?.["x-ui-category"]?.some((c) => (c.view as string | undefined) === code) === true;
  const pick = (fits: (kind: string) => boolean) => all.map((k) => k.kind).filter(fits);
  // Внешний распознаватель и мультикамерный трекер стоят на сервере
  const onServer = (kind: string) => group(kind, "detsrv");
  const isPanel = (kind: string) => has(kind, "vms.acs/1") && kinds.get(kind)?.parents.includes(null) === true;

  if (slice === "det") return { kinds: pick((k) => has(k, "vms.detector/1") || onServer(k)), takes: () => true };
  if (slice === "acfa")
    return {
      kinds: pick((k) => has(k, "vms.acs/1") || view(k, "acfa")),
      takes: (kind, above) => [...above, kind].some(isPanel),
    };
  if (slice !== "cam") return null;
  const devices = all.filter(({ kind, shape, parents }) => {
    if (shape === "document" || NOT_DEVICE.some((p) => has(kind, p))) return false;
    if (onServer(kind)) return true;
    const ofServer = parents.every((p) => p !== null && has(p, "vms.server/1"));
    const service = view(kind, "sys") && parents.every((p) => p === null || has(p, "vms.server/1"));
    return !ofServer && !service;
  });
  return {
    kinds: devices.map((k) => k.kind),
    takes: (kind, above) =>
      onServer(kind) ||
      (!above.some((k) => isPanel(k)) &&
        !(
          kinds.get(kind)?.parents.some((p) => p !== null && has(p, "vms.server/1")) === true &&
          has(above.at(-1) ?? "", "vms.server/1")
        )),
  };
}
