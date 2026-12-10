import { useQueryClient } from "@tanstack/react-query";
import { putModes, setModeCurrent } from "../../../core/api/gen/contract";
import type { ModeCurrent, ObjectMode } from "../../../core/api/gen/contract.schemas";
import { ApiError } from "../../../core/api/problem";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { wallDate } from "../../../core/zone";
import { toast } from "../../../ui/toasts";
import { modesQuery, useAct, useInTurn, useLists } from "../queries";
import { isActive } from "../schedule/math";
import { useScheduleText } from "../schedule/useScheduleText";

const KEYS = ["modes", "modeCurrent", "rules"];
const HOUR = 3_600_000;
export const MANUAL_MAX = 8 * HOUR;
// Часы клиента и сервера расходятся: ровно предел сервер бы не принял
export const SPARE = 30_000;

/** Режимы: что действует, правка списка, ручное включение. */
export function useModes() {
  const t = useT();
  const act = useAct();
  const inTurn = useInTurn();
  const client = useQueryClient();
  const { when, shortDate } = useScheduleText();
  const { modes, current, schedules, groups, rules } = useLists();
  const name = (id: string | null | undefined) =>
    id ? (modes.find((m) => m.id === id)?.name ?? t("rules.mode.gone")) : t("rules.mode.usual");
  const bySchedule = (at: Date) =>
    modes.find((m) => {
      const s = schedules.find((x) => x.id === m.scheduleId);
      return s && isActive(s, groups, wallDate(at.getTime()));
    });
  const offRules = (m: ObjectMode | undefined) =>
    m ? rules.filter((r) => m.off?.all || m.off?.ruleIds.includes(r.id)) : [];
  const end = current?.until ? new Date(current.until) : null;
  /** Конец ручного срока */
  const until = current?.source === "manual" ? end : null;
  const nowText = until
    ? t("rules.mode.manualUntil", { at: until })
    : end && current?.modeId
      ? t("rules.mode.scheduleUntil", { when: when(end) })
      : "";

  const overlaps = (e: unknown) => {
    const problem = e instanceof ApiError ? e.problem : null;
    const { modeId, from, to } = problem?.params ?? {};
    if (
      problem?.code !== "SCHEDULE_OVERLAP" ||
      typeof modeId !== "string" ||
      typeof from !== "string" ||
      typeof to !== "string"
    )
      return undefined;
    const at = new Date(from);
    return t("rules.mode.overlapNo", {
      ...{ name: name(modeId), date: shortDate(wallDate(at.getTime())), at, to: new Date(to) },
    });
  };

  // Список режимов уходит целиком. Прежний — из кэша: удаление ждёт отсчёт, за это время список мог измениться
  const save = (edit: (was: ObjectMode[]) => ObjectMode[], text?: string) => inTurn(() => put(edit, text));
  const put = async (edit: (was: ObjectMode[]) => ObjectMode[], text?: string): Promise<boolean> => {
    const was = client.getQueryData(modesQuery.queryKey);
    if (!was) return false;
    const res = await act(
      KEYS,
      () => putModes({ items: edit(was.items).map(writable) }, ifMatch(was.version)),
      overlaps,
    );
    if (!res) return false;
    const undo = async () => {
      if (await act(KEYS, () => putModes({ items: was.items.map(writable) }, ifMatch(res.value.version))))
        toast(t("rules.undone"));
    };
    if (text !== undefined) toast(text, { label: t("common.undo"), run: () => void undo() });
    return true;
  };
  const change = (id: string, set: Partial<ObjectMode>, text: string) =>
    save((was) => was.map((m) => (m.id === id ? { ...m, ...set } : m)), text);

  const write = (modeId: string | null, to: string | null) => act(KEYS, () => setModeCurrent({ modeId, until: to }));
  const back = (was: ModeCurrent | null) => () =>
    void (was?.source === "manual" ? write(was.modeId, was.until) : write(null, null));
  const turnOn = async (id: string | null, to: Date) => {
    const at = new Date(Math.min(to.getTime(), Date.now() + MANUAL_MAX - SPARE));
    if (await write(id, at.toISOString()))
      toast(t("rules.mode.turnedOn", { name: name(id), at }), { label: t("common.undo"), run: back(current) });
  };
  const toSchedule = async () => {
    const res = await write(null, null);
    if (res)
      toast(t("rules.mode.returned", { name: name(res.value.modeId) }), {
        label: t("common.undo"),
        run: back(current),
      });
  };
  return { name, bySchedule, offRules, until, nowText, save, change, turnOn, toSchedule };
}

/** Режим в теле записи: builtin ведёт сервер, клиент его не шлёт, как старая. */
function writable(mode: ObjectMode): ObjectMode {
  const body = { ...mode };
  delete body.builtin;
  return body;
}
