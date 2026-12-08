import type { Unit } from "../core/api/gen/contract.schemas";
import { addSteps, drafts, dropSteps } from "../core/draft/drafts";
import { hasAbility } from "../core/kinds/abilities";
import type { System } from "../core/kinds/system";

const PERIPHERY = ["mic", "spk", "sensor", "relay"];
const ACS = ["acfa", "acfa_sensor", "acfa_lock", "acfa_fence"];
const OP = "moveUnit";

/** Виды, к которым переносят объект: его родители, кроме сервера и СКУД. */
export const hostKinds = ({ kinds }: Pick<System, "kinds">, kind: string) =>
  (kinds.get(kind)?.parents ?? []).filter((k) => k !== null && k !== "server" && !ACS.includes(k));

/** Микрофон, динамик, вход и выход камеры переносят к другой камере. */
export const movesToCamera = (system: System, kind: string, parentKind: string | undefined) =>
  PERIPHERY.includes(kind) &&
  hasAbility(system, kind, "move") &&
  system.can("createOperation") &&
  parentKind !== undefined &&
  hostKinds(system, kind).includes(parentKind);

const isMove = (s: { op: string; item: { move?: unknown } }) => s.op === OP && typeof s.item.move === "string";

/** Камера из плана, если перенос уже в нём. */
export const plannedHost = (uid: string) => drafts.getState().steps[uid]?.find(isMove)?.item.move;

/** Перенос ложится в план объекта; к прежней камере — снимает его. */
export function planMove(unit: Unit, host: Unit, label: string, was: string | undefined) {
  const own = drafts.getState().steps[unit.uid] ?? [];
  dropSteps(own.filter(isMove));
  if (host.uid === unit.parentId) return;
  addSteps(unit.uid, [
    {
      owner: unit.uid,
      step: Math.max(0, ...own.map((s) => s.step)) + 1,
      op: OP,
      item: { uid: unit.uid, move: host.uid },
      version: unit.version,
      label,
      ...(was !== undefined && { was }),
      result: host.name,
    },
  ]);
}
