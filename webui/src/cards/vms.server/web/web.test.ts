import { expect, test } from "vitest";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { urls, webErrors, webOf } from "./web";

const unit = { uid: "s", kind: "server", name: "s", version: "1", properties: {} } as unknown as Unit;
const web = webOf(unit);

test("без ошибок — умолчания", () => {
  expect(webErrors(web, { from: 9001, to: 9009 })).toEqual({});
});
test("черновик поверх сервера", () => {
  const draft = { base: unit, edits: [{ path: ["properties", "webServer", "httpPort"], value: 8080 }] };
  expect(webOf(unit, draft).httpPort).toBe(8080);
});
test("порт пустой, вне пределов, под видео", () => {
  expect(webErrors({ ...web, httpPort: undefined }).httpPort).toEqual({ type: "range" });
  expect(webErrors({ ...web, httpPort: 70000 }).httpPort).toEqual({ type: "range" });
  expect(webErrors({ ...web, httpPort: 9005 }, { from: 9001, to: 9009 }).httpPort?.type).toBe("reserved");
});
test("два одинаковых порта: ошибка у последнего правленого, иначе у второго", () => {
  const same = { ...web, httpPort: 554 };
  expect(webErrors(same)).toEqual({ rtspPort: { type: "taken", by: "httpPort" } });
  expect(webErrors(same, undefined, "httpPort")).toEqual({ httpPort: { type: "taken", by: "rtspPort" } });
});
test("префикс начинается с «/» и без пробелов", () => {
  expect(webErrors({ ...web, urlPrefix: "vms" }).urlPrefix?.type).toBe("noSlash");
  expect(webErrors({ ...web, urlPrefix: "/v ms" }).urlPrefix?.type).toBe("space");
});
test("адреса: обычный порт не пишем, HTTPS — первым", () => {
  expect(urls({ ...web, urlPrefix: "/vms", httpPort: 8080 }, "10.0.0.1", true)).toEqual([
    "https://10.0.0.1/vms/",
    "http://10.0.0.1:8080/vms/",
  ]);
  expect(urls({ ...web, enabled: false }, "10.0.0.1", true)).toEqual([]);
});
