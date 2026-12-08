import { expect, test } from "vitest";
import { serviceUrl } from "./service";

const meta = (known: Record<string, string>) => (name: string) => known[name] ?? null;
const open = { "consolem-assist-public": "https://pub.example" };

test("адрес службы", () => {
  expect(serviceUrl("", "altumur.github.io", meta(open))).toBe("https://pub.example");
  expect(serviceUrl("", "localhost", meta(open))).toBe("");
  expect(serviceUrl("?assist=http://x:1/", "localhost", meta({}))).toBe("http://x:1");
  expect(serviceUrl("?assist=javascript:1", "localhost", meta({}))).toBe("");
});
test("со своим бэкендом службы нет", () => {
  expect(serviceUrl("?assist=http://x", "h", meta({ "consolem-api": "api" }))).toBe("");
  expect(serviceUrl("?assist=http://x&api=/api", "h", meta({}))).toBe("");
});
