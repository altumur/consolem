import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown, type Draft } from "../../core/draft/draft";
import { useDrafts } from "../../core/draft/drafts";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitQuery } from "../../core/units/queries";
import { hasSendMode, SEND_PATH } from "../../form/deviceEdits";
import { entries, type FieldSchema } from "../../form/schema";

/** «Отправлять настройки устройству»: консоль пишет параметры в камеру, а не только показывает их. */
export interface SendMode {
  /** Система объявила режим у камеры или регистратора. Нет режима — «только для чтения» решает схема */
  known: boolean;
  on: boolean;
  rtsp: boolean;
  /** Регистратор камеры: переключатель у него */
  recorder: Unit | null;
  /** Включено в черновике регистратора, камера ещё не знает */
  late: boolean;
}
export function useSendMode(camera: Unit): SendMode {
  const parent = useQuery({ ...unitQuery(camera.parentId ?? ""), enabled: camera.parentId !== null }).data;
  const { kinds } = useSystem();
  const drafts = useDrafts((s) => s.drafts);
  return sendMode(camera, parent, drafts, kinds);
}
export function sendMode(
  camera: Unit,
  parent: Unit | undefined,
  drafts: Readonly<Record<string, Draft>>,
  kinds: System["kinds"],
): SendMode {
  const recorder = parent?.kind === "ipsrv" ? parent : null;
  const get = (u: Unit, path: string[]) => shown(u, drafts[u.uid], path);
  const isRtsp = (u: Unit) => {
    const vendor = get(u, ["properties", "vendor"]);
    return typeof vendor === "string" && /^rtsp$/i.test(vendor.trim());
  };
  const has = (u: Unit) => hasSendMode(kinds, u.kind);
  const sends = (u: Unit) => !has(u) || get(u, SEND_PATH) === "console";
  const rtsp = isRtsp(camera);
  const own = sends(camera);
  const above = !recorder || (!isRtsp(recorder) && sends(recorder));
  return {
    known: has(camera) || (recorder !== null && has(recorder)),
    rtsp,
    recorder,
    on: !rtsp && own && above,
    late: recorder !== null && has(recorder) && above && !own,
  };
}

/** Есть ли на вкладке параметры самой камеры. */
export const hasDeviceFields = (schema: FieldSchema, tabKey: string) =>
  entries(schema).some(([, p]) => p["x-dev"] && p["x-ui-tab"]?.key === tabKey);

export { deviceEdits, SEND_PATH, streamDeviceEdits } from "../../form/deviceEdits";
