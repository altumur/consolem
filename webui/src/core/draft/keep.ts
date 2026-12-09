import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { meQuery } from "../kinds/queries";
import { learning } from "../learn/mode";
import { useSystem } from "../kinds/SystemProvider";
import type { System } from "../kinds/system";
import { unitsByIds } from "../units/lists";
import type { Draft, Path } from "./draft";
import { drafts } from "./drafts";

const KEY = "consolem.webui.draft";
interface Kept {
  userId: string;
  drafts: Record<string, Draft>;
  /** Сколько правок не сохраняем: секреты и шаги своих страниц */
  lost: number;
}
const SECRET = /pass|secret|token|login|user|пароль/i;

/** Пароль и имя пользователя в хранилище браузера не пишем. */
function isSecret({ kinds }: Pick<System, "kinds">, kind: string, path: Path): boolean {
  if (path.some((key) => SECRET.test(key))) return true;
  const fields = kinds.get(kind)?.schema["properties"] as Record<string, Record<string, unknown>> | undefined;
  const field = fields?.[path[1] ?? ""];
  return field?.["writeOnly"] === true || field?.["format"] === "password";
}

/** Что из черновика можно положить в хранилище; null — нечего. */
export function keptOf(system: Pick<System, "kinds">, userId: string, state = drafts.getState()): Kept | null {
  let lost = Object.values(state.steps).flat().length;
  const kept = Object.entries(state.drafts).flatMap(([uid, draft]) => {
    const edits = draft.edits.filter((e) => !isSecret(system, draft.base.kind, e.path));
    lost += draft.edits.length - edits.length;
    // undefined («снято») в JSON не живёт, null для плана — то же
    return edits.length
      ? [[uid, { ...draft, edits: edits.map((e) => ({ ...e, value: e.value ?? null })) }] as const]
      : [];
  });
  return kept.length || lost ? { userId, drafts: Object.fromEntries(kept), lost } : null;
}

/** Черновик переживает перезагрузку вкладки. Сколько объектов вернулось и сколько правок нет — onBack. */
export function useKeptDrafts(onBack: (back: number, lost: number) => void) {
  const system = useSystem();
  const { userId } = useSuspenseQuery(meQuery).data;
  const restore = useEffectEvent(async () => {
    const saved = sessionStorage.getItem(KEY);
    if (saved === null) return;
    sessionStorage.removeItem(KEY);
    const kept = JSON.parse(saved) as Kept;
    // В той же вкладке вошёл другой человек
    if (userId !== kept.userId) return;
    const units = await unitsByIds(Object.keys(kept.drafts), system.limits.idsMax);
    const alive = new Set(units.map((u) => u.uid));
    const back = Object.entries(kept.drafts).filter(([uid]) => alive.has(uid));
    const gone = Object.entries(kept.drafts).flatMap(([uid, d]) => (alive.has(uid) ? [] : d.edits));
    drafts.setState((s) => ({ drafts: { ...Object.fromEntries(back), ...s.drafts } }));
    onBack(back.length, kept.lost + gone.length);
  });
  const keep = useEffectEvent(() => {
    const kept = keptOf(system, userId);
    if (kept) sessionStorage.setItem(KEY, JSON.stringify(kept));
    else sessionStorage.removeItem(KEY);
  });
  useEffect(() => {
    // Показ рабочего черновика не берёт и не стирает
    if (learning) return;
    // Не вернулось — черновика просто нет, работе это не мешает
    restore().catch(() => undefined);
    const save = () => {
      keep();
    };
    // Пишем при каждой правке: Safari при перезагрузке не всегда успевает pagehide
    const stop = drafts.subscribe(save);
    window.addEventListener("pagehide", save);
    return () => {
      stop();
      window.removeEventListener("pagehide", save);
    };
  }, []);
}
