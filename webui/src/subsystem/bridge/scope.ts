import { getUnit } from "../../core/api/gen/contract";
import { ApiError } from "../../core/api/problem";
import type { Json, Owner } from "../messages";
import { Refusal } from "./refusal";
import { isPathValue } from "./request";

const DEPTH = 32;

/** Свой объект страницы: тот, для которого открыта рамка, и его потомки. У страницы раздела своего нет. */
export async function inScope(uid: string, owner: Owner, read: typeof getUnit = getUnit): Promise<boolean> {
  let at: string | null = owner.uid === null ? null : uid;
  for (let i = 0; i < DEPTH && at; i++) {
    if (at === owner.uid) return true;
    if (!isPathValue(at)) return false;
    try {
      at = (await read(at)).parentId;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return false;
      throw e;
    }
  }
  return false;
}

/** Журнал — только своего объекта и без аудита. */
export async function journalParams(params: Json, owner: Owner, read?: typeof getUnit): Promise<Json> {
  const list = (v: unknown) =>
    (Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(",") : []).map((x) => x.trim()).filter(Boolean);
  const category = list(params["category"]);
  if (category.includes("audit"))
    throw new Refusal("NOT_SUPPORTED", { field: "/params/category", text: "page.no.audit" });
  const devices = list(params["deviceId"]);
  for (const uid of devices)
    if (!(await inScope(uid, owner, read)))
      throw new Refusal("NOT_SUPPORTED", { field: "/params/deviceId", text: "page.no.journal" });
  return {
    ...params,
    category: category.length ? category : ["alarm", "info"],
    deviceId: devices.length ? devices : owner.uid,
  };
}
