import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown, type Draft, type Edit } from "../../core/draft/draft";
import { useDrafts } from "../../core/draft/drafts";
import { unitQuery } from "../../core/units/queries";
import { entries, type FieldSchema } from "../../form/schema";

export const SEND_PATH = ["properties", "streamsMode"];
// У потока эти параметры тоже хранит устройство, хотя схема их не помечает
const STREAM_DEVICE = ["res", "fps"];

/** «Отправлять настройки устройству»: консоль пишет параметры в камеру, а не только показывает их. */
export interface SendMode {
  on: boolean;
  rtsp: boolean;
  /** Регистратор камеры: переключатель у него */
  recorder: Unit | null;
  /** Включено в черновике регистратора, камера ещё не знает */
  late: boolean;
}
export function useSendMode(camera: Unit): SendMode {
  const parent = useQuery({ ...unitQuery(camera.parentId ?? ""), enabled: camera.parentId !== null }).data;
  const recorder = parent?.kind === "ipsrv" ? parent : null;
  const drafts = useDrafts((s) => s.drafts);
  const isConsole = (u: Unit) => shown(u, drafts[u.uid], SEND_PATH) === "console";
  const vendor = shown(camera, drafts[camera.uid], ["properties", "vendor"]);
  const rtsp = typeof vendor === "string" && /^rtsp$/i.test(vendor.trim());
  const own = isConsole(camera);
  const above = recorder ? isConsole(recorder) : true;
  return { rtsp, recorder, on: !rtsp && own && above, late: recorder !== null && above && !own };
}

/** Есть ли на вкладке параметры самой камеры. */
export const hasDeviceFields = (schema: FieldSchema, tabKey: string) =>
  entries(schema).some(([, p]) => p["x-dev"] && p["x-ui-tab"]?.key === tabKey);

/** Правки параметров устройства в черновике. */
export const deviceEdits = (schema: FieldSchema, draft: Draft | undefined): readonly Edit[] =>
  (draft?.edits ?? []).filter(({ path: [, name = ""] }) => schema.properties?.[name]?.["x-dev"]);

export const streamDeviceEdits = (schema: FieldSchema, draft: Draft | undefined): readonly Edit[] =>
  (draft?.edits ?? []).filter(
    ({ path: [, name = ""] }) => STREAM_DEVICE.includes(name) || schema.properties?.[name]?.["x-dev"],
  );
