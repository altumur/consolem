import type { Unit } from "../../core/api/gen/contract.schemas";
import { drafts } from "../../core/draft/drafts";
import { setOwnSteps, useOwnSteps } from "../../core/draft/ownStep";
import { useT } from "../../core/i18n/I18n";

export const REPLACE = "replace";
const FIELDS = ["vendor", "model", "ip", "port"] as const;
type Name = (typeof FIELDS)[number];
export type Replacement = Readonly<Partial<Record<Name, string>>>;

const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
/** Порта нет в записи — он 80. */
export const ownValue = (unit: Unit, name: Name) =>
  text(unit.properties[name]) || (name === "port" && unit.properties["ip"] ? "80" : "");

/** Другое устройство на том же месте: обычной правкой эти поля не меняют, в плане это один шаг. */
export function useReplacement(unit: Unit): Replacement {
  const [step] = useOwnSteps(unit.uid, REPLACE);
  const params: Readonly<Record<string, unknown>> = step?.item.params ?? {};
  return Object.fromEntries(FIELDS.flatMap((name) => (name in params ? [[name, text(params[name])]] : [])));
}

export function usePutReplacement(unit: Unit): (next: Replacement) => void {
  const t = useT();
  return (next) => {
    const changed = FIELDS.filter((name) => next[name] !== undefined && next[name] !== ownValue(unit, name));
    if (!changed.length) {
      setOwnSteps(unit.uid, REPLACE, []);
      return;
    }
    const params = Object.fromEntries(
      changed.map((name) => [name, name === "port" ? Number(next.port) : (next[name] ?? "").trim()]),
    );
    const result = changed
      .map((name) => t(`ips.replace.${name}`, { from: ownValue(unit, name) || "—", to: next[name] || "—" }))
      .join("; ");
    setOwnSteps(unit.uid, REPLACE, [
      {
        item: { uid: unit.uid, action: REPLACE, params },
        // Команда не идёт операцией
        alone: true,
        label: t("ips.replace.label", { name: unit.name }),
        was: changed.map((name) => ownValue(unit, name) || "—").join(" · "),
        result,
      },
    ]);
  };
}

/** Шаг замены сейчас; ответ возвращает его. */
export function keepReplacement({ uid }: Unit): () => void {
  const was = (drafts.getState().steps[uid] ?? []).filter((s) => s.op === REPLACE);
  return () => setOwnSteps(uid, REPLACE, was);
}

export type Problem = "ip" | "port" | "model";
/** Что не так с заменой — до запроса к серверу. */
export function problemsOf(unit: Unit, next: Replacement, port: { min: number; max: number }): ReadonlySet<Problem> {
  const bad = new Set<Problem>();
  const value = (name: Name) => next[name] ?? ownValue(unit, name);
  const isNew = (name: Name) => next[name] !== undefined && next[name] !== ownValue(unit, name);
  if (!FIELDS.some(isNew)) return bad;
  const ip = value("ip").trim();
  if ("ip" in unit.properties) {
    if ((isNew("ip") || isNew("vendor") || isNew("model")) && (!ip || ip === "0.0.0.0" || ip === "::")) bad.add("ip");
    const n = Number(value("port"));
    if (isNew("port") && !(Number.isInteger(n) && n >= port.min && n <= port.max)) bad.add("port");
  }
  if ((isNew("vendor") || isNew("model")) && !value("model").trim()) bad.add("model");
  return bad;
}
