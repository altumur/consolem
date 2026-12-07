import { putModes, setModeCurrent } from "../../../core/api/gen/contract";
import type { ModeCurrent, ObjectMode } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { toast } from "../../../ui/toasts";
import { useAct, useLists } from "../queries";
import { isActive } from "../schedule/math";

const KEYS = ["modes", "modeCurrent", "rules"];
const HOUR = 3_600_000;
export const MANUAL_MAX = 8 * HOUR;
// Часы клиента и сервера расходятся: ровно предел сервер бы не принял
const SPARE = 30_000;

/** Режимы: что действует, правка списка, ручное включение. */
export function useModes() {
  const t = useT();
  const act = useAct();
  const { modes, modesVersion, current, schedules, groups, rules } = useLists();
  const name = (id: string | null | undefined) =>
    id ? (modes.find((m) => m.id === id)?.name ?? t("rules.mode.gone")) : t("rules.mode.usual");
  const bySchedule = (at: Date) =>
    modes.find((m) => {
      const s = schedules.find((x) => x.id === m.scheduleId);
      return s && isActive(s, groups, at);
    });
  const offRules = (m: ObjectMode | undefined) =>
    m ? rules.filter((r) => m.off?.all || m.off?.ruleIds.includes(r.id)) : [];

  // Список режимов уходит целиком
  const save = async (items: ObjectMode[], text: string) => {
    const res = await act(KEYS, () => putModes({ items }, ifMatch(modesVersion)));
    if (res)
      toast(text, {
        label: t("common.undo"),
        run: () => void act(KEYS, () => putModes({ items: modes }, ifMatch(res.value.version))),
      });
  };
  const change = (id: string, set: Partial<ObjectMode>, text: string) =>
    save(
      modes.map((m) => (m.id === id ? { ...m, ...set } : m)),
      text,
    );

  const write = (modeId: string | null, until: string | null) => act(KEYS, () => setModeCurrent({ modeId, until }));
  const back = (was: ModeCurrent | null) => () =>
    void (was?.source === "manual" ? write(was.modeId, was.until) : write(null, null));
  const turnOn = async (id: string | null, until: Date) => {
    const at = new Date(Math.min(until.getTime(), Date.now() + MANUAL_MAX - SPARE));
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
  return { name, bySchedule, offRules, save, change, turnOn, toSchedule };
}
