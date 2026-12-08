import { describe, expect, test } from "vitest";
import { apiAddress } from "./connection";

const meta = [
  { name: "viewport", content: "width=device-width" },
  { name: "consolem-api", content: "api" },
];

describe("адрес API", () => {
  test("?api= главнее meta", () => {
    expect(apiAddress("?api=http://host:1", meta)).toBe("http://host:1");
  });
  test("без ?api= — из meta", () => {
    expect(apiAddress("", meta)).toBe("api");
  });
  test("ничего нет — встроенный сервер", () => {
    expect(apiAddress("", [])).toBeNull();
  });
});
