import { expect, test, vi } from "vitest";
import english from "../../../lang/en.json";
import { loadMessages, type Messages } from "./languages";

test("чего нет в третьем языке, показано по-английски", async () => {
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json(english)));
  const load = (): Promise<Messages> => Promise.resolve({ "rail.hardware": "Geräte" });
  const messages = await loadMessages({ code: "de", name: "Deutsch", dir: "ltr", load });
  expect(messages["rail.hardware"]).toBe("Geräte");
  expect(messages["rail.journal"]).toBe("Log");
});
