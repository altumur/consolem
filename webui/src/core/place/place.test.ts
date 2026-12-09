import { describe, expect, test } from "vitest";
import { DEFAULT_PLACE, loadPlace, parsePlace, place } from "./place";

describe("config.json", () => {
  test("поля поверх умолчаний", () => {
    expect(parsePlace('{"api":"/vms/api","demo":true}')).toEqual({ ...DEFAULT_PLACE, api: "/vms/api", demo: true });
    expect(parsePlace('{"login":null}')).toEqual({ ...DEFAULT_PLACE, login: null });
  });
  test("неверный JSON и неверные поля — ошибка, а не умолчания", () => {
    expect(parsePlace("{api:")).toMatchObject({ why: "json" });
    expect(parsePlace("[]")).toMatchObject({ why: "json" });
    expect(parsePlace('{"demo":"yes"}')).toMatchObject({ why: "field" });
    expect(parsePlace('{"api":""}')).toMatchObject({ why: "field" });
    expect(parsePlace('{"API":"x"}')).toEqual({ why: "unknown", detail: "API" });
  });
  test("файла нет — умолчания; сбой чтения — ошибка", async () => {
    const answer =
      (status: number, body = "") =>
      () =>
        Promise.resolve(new Response(body || null, { status }));
    expect(await loadPlace(answer(404))).toBeNull();
    expect(place()).toEqual(DEFAULT_PLACE);
    expect(await loadPlace(answer(500))).toEqual({ why: "read", detail: "HTTP 500" });
    expect(await loadPlace(() => Promise.reject(new TypeError("Failed to fetch")))).toMatchObject({ why: "read" });
    expect(await loadPlace(answer(200, '{"api":"/x"}'))).toBeNull();
    expect(place().api).toBe("/x");
  });
});
