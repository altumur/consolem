import { describe, expect, test } from "vitest";
import { DEFAULT_PLACE } from "../place/place";
import { apiAddress } from "./connection";

const other = { ...DEFAULT_PLACE, api: "https://vms.example/backend/api" };

describe("адрес API", () => {
  test("?api= главнее config.json", () => {
    expect(apiAddress("?api=http://host:1", other)).toBe("http://host:1");
  });
  test("без ?api= — из config.json", () => {
    expect(apiAddress("", other)).toBe("https://vms.example/backend/api");
  });
  test("нет config.json — api/ от страницы", () => {
    expect(apiAddress("", DEFAULT_PLACE)).toBe("api");
  });
  test("demo: true — встроенный сервер, но ?api= главнее", () => {
    expect(apiAddress("", { ...DEFAULT_PLACE, demo: true })).toBeNull();
    expect(apiAddress("?api=/", { ...DEFAULT_PLACE, demo: true })).toBe("/");
  });
});
