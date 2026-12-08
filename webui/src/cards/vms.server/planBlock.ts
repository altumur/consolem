import { draftRows, shown } from "../../core/draft/draft";
import { isOf } from "../../core/kinds/abilities";
import type { ProfileCard } from "../../core/kinds/card";
import { unitsQuery } from "../../core/units/lists";
import { asFields } from "../../form/schema";
import { isAllocated } from "../../tree/servers/useServerMove";
import { overlaps, peersOf, rangeOf, sizeNow } from "./ports";
import { lastEdit, reservedOf, webErrors, webOf } from "./web/web";

/** Ошибка портов закрывает план: сервер отказал бы в такой правке. */
export const planBlock: NonNullable<ProfileCard["planBlock"]> = async (draft, system, client) => {
  const { base: unit } = draft;
  const edited = new Set(draftRows(draft).map((r) => r.path[1]));
  if (edited.has("webServer") && isOf(system, unit.kind, "vms.webserver/1")) {
    const errors = webErrors(webOf(unit, draft), reservedOf(unit), lastEdit(draft));
    if (Object.keys(errors).length) return "server.blockWeb";
  }
  const schema = asFields(system.kinds.get(unit.kind)?.schema).properties?.["portRangeSize"];
  if (!schema) return null;
  const { size, bad } = sizeNow(unit, draft, schema);
  if (bad && (edited.has("portRangeSize") || size != null)) return "server.blockNet";
  // Пересечение, которое уже есть на серверах, правке других полей не мешает
  const ip = shown(unit, draft, ["properties", "publicIp"]);
  if (!(edited.has("portRangeSize") || edited.has("publicIp")) || typeof ip !== "string" || !ip.trim()) return null;
  if (!unit.domainId) return null;
  const servers = await client.query(unitsQuery({ implements: "vms.server/1", domainId: unit.domainId }));
  const range = rangeOf(shown(unit, draft, ["properties", "port"]), size);
  const peers = peersOf(servers.filter(isAllocated), unit.uid, ip.trim(), schema.default);
  return peers.some((p) => overlaps(p.range, range)) ? "server.blockNet" : null;
};
