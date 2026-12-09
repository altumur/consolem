import { expect, test } from "vitest";
import { DEFAULT_PLACE } from "../core/place/place";
import { serviceUrl } from "./service";

const demo = { ...DEFAULT_PLACE, demo: true };

test("адрес службы", () => {
  expect(serviceUrl("", { ...demo, assist: "https://pub.example/" })).toBe("https://pub.example");
  expect(serviceUrl("", demo)).toBe("");
  expect(serviceUrl("?assist=http://x:1/", demo)).toBe("http://x:1");
  expect(serviceUrl("?assist=javascript:1", demo)).toBe("");
});
test("со своим бэкендом службы нет", () => {
  expect(serviceUrl("?assist=http://x", { ...DEFAULT_PLACE, assist: "http://y" })).toBe("");
  expect(serviceUrl("?assist=http://x&api=/api", demo)).toBe("");
});
