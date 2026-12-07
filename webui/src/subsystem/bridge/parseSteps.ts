import type { OperationItemRequest, UnitCreate } from "../../core/api/gen/contract.schemas";
import { isRecord, isStrings, type Json } from "../messages";
import { invalid, Refusal } from "./refusal";

const STEP_KEYS = ["patch", "createUnit", "delete", "move", "folders"] as const;
const CREATE_KEYS = ["kind", "parentId", "name", "domainId", "folders", "properties", "candidateId", "children"];
const isUid = (v: unknown): v is string => typeof v === "string" && !["", ".", ".."].includes(v);

/** Вызов draft → шаги операции (api/SETUP-UI.md, «Как шаг draft ложится на шаг операции»). own — uid страницы. */
export function parseSteps(op: string, params: Json, body: unknown, own: string | null): OperationItemRequest[] {
  const uid = String(params["uid"]);
  const steps = (): OperationItemRequest[] => {
    switch (op) {
      case "patchUnit":
        if (!isRecord(body)) throw invalid("/body");
        return [notOwn({ uid, patch: body }, "/params/uid", own)];
      case "deleteUnit":
        return [notOwn({ uid, delete: true }, "/params/uid", own)];
      case "moveUnit": {
        const to = isRecord(body) ? body["parentId"] : undefined;
        if (!isRecord(body) || !(to === null || isUid(to))) throw invalid("/body/parentId");
        const more = isRecord(body["params"]) && Object.keys(body["params"]).length ? { params: body["params"] } : {};
        return [notOwn({ uid, move: to, ...more }, "/params/uid", own)];
      }
      case "createUnits":
        return itemsOf(body).map((x, i) => {
          const at = `/body/items/${i}`;
          if (!isRecord(x)) throw invalid(at);
          if (!isUid(x["parentId"])) throw new Refusal("NOT_SUPPORTED");
          return { uid: x["parentId"], createUnit: unitCreate(x, at) };
        });
      case "deleteObjects":
        return itemsOf(body).map((x, i) => {
          const at = `/body/items/${i}/id`;
          if (!isRecord(x) || !isUid(x["id"])) throw invalid(at);
          return notOwn({ uid: x["id"], delete: true }, at, own);
        });
      case "createOperation":
        return itemsOf(body).map((x, i) => notOwn(operationStep(x, `/body/items/${i}`), `/body/items/${i}/uid`, own));
      default:
        throw new Refusal("NOT_SUPPORTED");
    }
  };
  // Удалить один объект дважды нельзя, и число в вопросе — число разных объектов
  return steps().filter((s, i, all) => !s.delete || all.findIndex((x) => x.delete && x.uid === s.uid) === i);
}

function itemsOf(body: unknown): unknown[] {
  const items = isRecord(body) ? body["items"] : null;
  if (!Array.isArray(items) || !items.length) throw invalid("/body/items");
  return items;
}

/** Свой объект страница меняет сообщением change; удалять, переносить и менять его папки она не может. */
function notOwn(item: OperationItemRequest, field: string, own: string | null): OperationItemRequest {
  if (item.uid !== own) return item;
  if (item.patch) throw invalid(field);
  if (item.delete || item.move !== undefined) throw new Refusal("NOT_SUPPORTED", { field, text: "page.no.own" });
  if (item.folders) throw new Refusal("NOT_SUPPORTED", { field, text: "page.no.ownFolders" });
  return item;
}

function operationStep(x: unknown, at: string): OperationItemRequest {
  if (!isRecord(x) || !isUid(x["uid"])) throw invalid(`${at}/uid`);
  const keys = Object.keys(x).filter((k) => k !== "uid" && x[k] !== undefined);
  const key = STEP_KEYS.find((k) => keys.includes(k));
  // Команда — не шаг черновика: её страница вызывает runUnitAction
  if (!key || keys.some((k) => k !== key && !(k === "params" && key === "move"))) throw new Refusal("NOT_SUPPORTED");
  const value = x[key];
  const fits = {
    patch: isRecord(value),
    createUnit: isRecord(value),
    delete: value === true,
    move: value === null || isUid(value),
    folders: Array.isArray(value) && value.every(isUid),
  }[key];
  if (!fits) throw key === "delete" ? new Refusal("NOT_SUPPORTED") : invalid(`${at}/${key}`);
  if (key === "createUnit") unitCreate(value as Json, `${at}/createUnit`, true);
  return x as unknown as OperationItemRequest;
}

/** Тело нового объекта — по схеме UnitCreate сразу: иначе сервер отказал бы всей операции при «Применить». */
function unitCreate(x: Json, at: string, inOperation = false): UnitCreate {
  if (typeof x["kind"] !== "string" || !x["kind"]) throw invalid(`${at}/kind`);
  if (!isRecord(x["properties"])) throw invalid(`${at}/properties`);
  if (x["name"] !== undefined && typeof x["name"] !== "string") throw invalid(`${at}/name`);
  if (x["folders"] !== undefined && !isStrings(x["folders"])) throw invalid(`${at}/folders`);
  if (x["children"] !== undefined && !Array.isArray(x["children"])) throw invalid(`${at}/children`);
  // В шаге операции родителя называет uid шага
  const extra = Object.keys(x).find((k) => !CREATE_KEYS.includes(k) || (inOperation && k === "parentId"));
  if (extra !== undefined) throw invalid(`${at}/${extra}`);
  return x as unknown as UnitCreate;
}
