import { expect, test } from "vitest";
import { pageAddress } from "./address";
import { readMessage } from "./messages";

const BASE = "https://console.test/next/index.html";
const open = (url: string, more: { origin?: string; hint?: string } = {}) =>
  pageAddress({ url, expiresAt: "", ...(more.origin && { origin: more.origin }) }, more.hint, BASE);

test("настоящая страница — с другого происхождения: сообщения только с него и только ему", () => {
  expect(open("https://door.test/p?t=1")).toEqual({
    url: "https://door.test/p?t=1",
    sandbox: "allow-scripts allow-forms allow-same-origin",
    from: "https://door.test",
    to: "https://door.test",
  });
});

test("подсказка происхождения: из ответа, затем из описания вида", () => {
  const door = "https://door.test/p";
  expect(open(door, { origin: "https://a.test/x", hint: "https://b.test" })).toMatchObject({ from: "https://a.test" });
  expect(open(door, { hint: "https://b.test" })).toMatchObject({ to: "https://b.test" });
});

test("страница стенда на происхождении консоли — без allow-same-origin", () => {
  const stand = { sandbox: "allow-scripts allow-forms", from: "null", to: "*" };
  expect(open("api/plugins/x/setup/index.html")).toMatchObject(stand);
  expect(open("https://console.test/next/api/plugins/x/index.html")).toMatchObject(stand);
});

test("другой адрес на происхождении консоли — отказ", () => {
  expect(open("https://console.test/other.html")).toBe("same");
  expect(open("https://console.test/next/api/plugins/../../secret.html")).toBe("same");
  expect(open("//console.test/other.html")).toBe("same");
  expect(open("https://door.test/p", { origin: "https://console.test" })).toBe("same");
  expect(open("https://door.test/p", { hint: "https://console.test" })).toBe("same");
});

test("адрес, который выполнил бы код, файл и не адрес — отказ", () => {
  for (const url of [
    "javascript:alert(1)",
    " java\tscript:alert(1)",
    "data:text/html,x",
    "file:///etc/passwd",
    "http://",
  ])
    expect(open(url)).toBe("bad");
  expect(open("https://door.test/p", { origin: "null" })).toBe("bad");
  expect(open(" ")).toBe("none");
});

test("сообщение — только от окна рамки, с её происхождения, знакомой версии", () => {
  const win = {} as Window;
  const data = { proto: "setup/1", type: "ready" };
  const from = "https://door.test";
  const good = { source: win, origin: from, data };
  expect(readMessage(good, win, from)).toEqual(data);
  expect(readMessage({ ...good, source: {} as Window }, win, from)).toBeNull();
  expect(readMessage({ ...good, source: null }, null, from)).toBeNull();
  expect(readMessage({ ...good, origin: "https://evil.test" }, win, from)).toBeNull();
  expect(readMessage({ ...good, origin: "null" }, win, from)).toBeNull();
  expect(readMessage({ ...good, data: { ...data, proto: "setup/2" } }, win, from)).toBeNull();
  expect(readMessage({ ...good, data: "ready" }, win, from)).toBeNull();
});
