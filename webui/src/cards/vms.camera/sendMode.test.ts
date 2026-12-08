import { expect, test } from "vitest";
import type { Unit, UnitKind } from "../../core/api/gen/contract.schemas";
import { sendMode } from "./sendMode";

const unit = (kind: string, properties: Unit["properties"] = {}) =>
  ({ uid: kind, kind, parentId: null, properties }) as unknown as Unit;
const kinds = (...declared: string[]) =>
  new Map(
    ["camera", "ipsrv"].map((kind) => [
      kind,
      { kind, schema: { properties: declared.includes(kind) ? { streamsMode: {} } : {} } } as unknown as UnitKind,
    ]),
  );
const sent = { streamsMode: "console" };

test("режим объявлен: параметры пишут, когда он включён", () => {
  expect(sendMode(unit("camera"), undefined, {}, kinds("camera"))).toMatchObject({ known: true, on: false });
  expect(sendMode(unit("camera", sent), undefined, {}, kinds("camera"))).toMatchObject({ known: true, on: true });
  const both = kinds("camera", "ipsrv");
  expect(sendMode(unit("camera"), unit("ipsrv", sent), {}, both)).toMatchObject({ on: false, late: true });
});

test("режима у вида нет: параметры не под замком", () => {
  expect(sendMode(unit("camera"), undefined, {}, kinds())).toMatchObject({ known: false, on: true });
  expect(sendMode(unit("camera"), unit("ipsrv"), {}, kinds())).toMatchObject({ known: false, on: true, late: false });
  expect(sendMode(unit("camera"), unit("ipsrv"), {}, kinds("ipsrv"))).toMatchObject({ known: true, on: false });
  expect(sendMode(unit("camera", { vendor: "RTSP" }), undefined, {}, kinds()).on).toBe(false);
});
