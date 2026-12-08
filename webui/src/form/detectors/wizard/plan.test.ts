import { describe, expect, test } from "vitest";
import type { Rule, Unit } from "../../../core/api/gen/contract.schemas";
import { copyZones, putField, type WizardDraft } from "./draft";
import { bodyOf, choicesOf, refusalOf, worldOf } from "./plan";
import { ruleOf, withCameras } from "./rules";

const unit = (uid: string, properties: Record<string, unknown>, parentId: string | null = null) =>
  ({ uid, kind: "x", name: uid, parentId, domainId: "d", version: "1", properties }) as Unit;
const option = (template: string, conflicts: string[] = []) => ({
  template,
  name: `Имя ${template}`,
  kind: "motion",
  sensitivityMin: 5,
  sensitivityMax: 50,
  conflicts,
});
const gate = unit("gate", { serverId: "s1", detectorOptions: [option("a", ["b"]), option("b", ["a"])] });
const yard = unit("yard", { serverId: "s1" });
const far = unit("far", { serverId: "s2" });
const cameras = [gate, yard, far];
const choices = choicesOf(
  { properties: { detectorKind: { enum: ["motion", "other"] }, analyticsKind: { enum: ["faceTV", "faceVA"] } } },
  cameras,
  (_, code) => code,
);
const choice = (key: string) => {
  const found = choices.find((c) => c.key === key);
  if (!found) throw new Error(key);
  return found;
};
const draft: WizardDraft = {
  camera: null,
  step: "what",
  choice: null,
  cameras: [],
  values: {},
  zones: {},
  rule: { mode: "record", minutes: 10, pick: null },
  enabled: true,
};

describe("что можно создать", () => {
  test("виды сервера, аналитика и шаблоны камер", () => {
    expect(choices.map((c) => c.key)).toEqual(["s:motion", "a:faceTV", "a:faceVA", "t:a", "t:b"]);
    expect(choice("t:a").cameras).toBe(1);
  });

  test("чем камера не подходит", () => {
    const detectors = [
      unit("d1", { detectorKind: "motion", builtin: true, template: "b" }, "gate"),
      unit("d2", { detectorKind: "other", analyticsKind: "faceVA" }, "yard"),
    ];
    const servers = [{ ...unit("s2", {}), status: { link: "offline" } } as Unit];
    const world = worldOf(cameras, detectors, servers, { faceTV: ["faceVA"] });
    const why = (key: string, camera: Unit) => refusalOf(choice(key), camera, world)?.code ?? null;
    expect(why("s:motion", gate)).toBeNull();
    expect(why("t:a", gate)).toBe("clash");
    expect(why("t:b", gate)).toBe("exists");
    expect(why("t:a", yard)).toBe("unable");
    expect(why("a:faceVA", yard)).toBe("exists");
    // Несовместимый детектор стоит на другой камере того же сервера
    expect(why("a:faceTV", gate)).toBe("clash");
    expect(why("s:motion", far)).toBe("offline");
  });
});

test("тело: вид, своя чувствительность камеры, общие настройки и зоны камеры", () => {
  const zone = { shape: "line", points: [] };
  const body = bodyOf(choice("t:a"), "det", gate, {
    ...draft,
    values: { minDurationSec: 3 },
    zones: { gate: { values: { zone } } },
    enabled: false,
  });
  expect(body.name).toBe("Имя a");
  expect(body.properties).toEqual({
    detectorKind: "motion",
    builtin: true,
    template: "a",
    sensitivity: 5,
    minDurationSec: 3,
    zone,
    enabled: false,
  });
});

test("зоны: копия не заменяет нарисованное руками, правка копии делает её своей", () => {
  const drawn = { ...draft, ...putField(draft, "gate", "zone", "Z1") };
  const two = { ...drawn, ...putField(drawn, "yard", "zone", "Z2") };
  const copied = { ...two, ...copyZones(two, { uid: "gate", name: "Ворота" }, ["gate", "yard", "far"]) };
  expect(copied.zones["yard"]).toEqual({ values: { zone: "Z2" } });
  expect(copied.zones["far"]).toEqual({ values: { zone: "Z1" }, from: "Ворота" });
  expect(putField(copied, "far", "zone", "Z3").zones?.["far"]).toEqual({ values: { zone: "Z3" } });
  expect(putField(drawn, "gate", "zone", undefined).zones).toEqual({});
});

test("правило: новое и с добавленными камерами", () => {
  const event = { event: "motion", match: {} };
  const made = ruleOf({ name: "Движение", owner: "me", kind: "camera", event, cameras: ["gate"] }, draft.rule);
  expect(made.steps).toHaveLength(1);
  const rule = { ...made, id: "r", version: "7", order: 1 } as Rule;
  const more = withCameras(rule, [event], ["gate", "yard"]);
  expect(more?.triggers[0]?.target?.include).toEqual([{ uid: "gate" }, { uid: "yard" }]);
  expect(more).not.toHaveProperty("id");
  expect(withCameras(rule, [event], ["gate"])).toBeNull();
});
