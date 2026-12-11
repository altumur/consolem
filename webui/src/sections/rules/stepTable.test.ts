import { describe, expect, it } from "vitest";
import { dropHidden } from "./stepTable";

describe("dropHidden", () => {
  it("запись на минуты — без afterSec и endEvents", () => {
    expect(dropHidden("record", { duration: "min", minutes: 10, afterSec: 0, endEvents: [] })).toEqual({
      duration: "min",
      minutes: 10,
    });
  });
  it("запись пока идёт событие — без minutes", () => {
    expect(dropHidden("record", { duration: "event", afterSec: 5, minutes: 10 })).toEqual({
      duration: "event",
      afterSec: 5,
    });
  });
  it("шаг без условий видимости не меняется", () => {
    expect(dropHidden("alarm", { priority: "high" })).toEqual({ priority: "high" });
  });
});
