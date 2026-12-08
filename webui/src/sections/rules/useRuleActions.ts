import { useQueryClient } from "@tanstack/react-query";
import { createAction } from "../../core/api/action";
import { deleteObjects, updateRules } from "../../core/api/gen/contract";
import type {
  ObjectsDeleteRequest,
  ObjectsDeleteResult,
  Rule,
  RulesUpdateRequest,
  RulesUpdateRequestItemsItemSet,
  RulesUpdateResult,
} from "../../core/api/gen/contract.schemas";
import { scheduleDelete } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { nav } from "../../core/nav/nav";
import { rulesQuery, undoNote } from "../../core/rules";
import { toast } from "../../ui/toasts";
import { useTill } from "./idle";
import { modeOf, modeSet, type RuleMode } from "./model";
import { useAct } from "./queries";
import { pageOption, pagePlace } from "../../core/nav/rulesPage";
import { clearMarks } from "./view";

const update = createAction<RulesUpdateRequest, RulesUpdateResult>((body) => updateRules(body));
const remove = createAction<ObjectsDeleteRequest, ObjectsDeleteResult>((body) => deleteObjects(body));

type Sets = readonly { id: string; set: RulesUpdateRequestItemsItemSet }[];

/** Действия над правилами: состояние, приглушение, удаление. Состояние можно отменить. */
export function useRuleActions() {
  const t = useT();
  const client = useQueryClient();
  const act = useAct();
  const problemText = useProblemText();
  const till = useTill();

  // Версии — из кэша: они свежие и сразу после прошлой записи
  const known = () => client.getQueryData<Rule[]>(rulesQuery.queryKey) ?? [];
  const write = async (sets: Sets, undo = false) => {
    const notes = undo ? await Promise.all(sets.map(({ id }) => undoNote(id))) : [];
    const rules = known();
    const items = sets.flatMap(({ id, set }, i) => {
      const r = rules.find((x) => x.id === id);
      const note = notes[i];
      const historyNote = note && { ...note, params: { ...note.params, state: true } };
      return r ? [{ ruleId: id, version: r.version, set, ...(historyNote && { historyNote }) }] : [];
    });
    const res = await act(["rules"], () => update({ items }));
    if (!res) return null;
    const failed = res.value.failed[0];
    if (failed)
      toast(t("rules.updateFailed", { n: res.value.failed.length, reason: problemText({ code: failed.code }) }));
    return res.value;
  };

  const setMode = async (ids: readonly string[], mode: RuleMode) => {
    const before: Sets = known()
      .filter((r) => ids.includes(r.id))
      .map((r) => ({ id: r.id, set: modeSet(modeOf(r)) }));
    const done = await write(ids.map((id) => ({ id, set: modeSet(mode) })));
    if (!done?.done.length) return;
    const changed = before.filter((b) => done.done.some((r) => r.id === b.id));
    toast(t("rules.stateDone", { n: changed.length, mode: t(`rules.mode.${mode}`) }), {
      label: t("common.undo"),
      run: () => void back(changed, true),
    });
  };

  /** Приглушить до времени или снять приглушение; можно отменить */
  const setMute = async (ids: readonly string[], to: { until: string; reason: string } | null) => {
    const before: Sets = known()
      .filter((r) => ids.includes(r.id))
      .map((r) => ({ id: r.id, set: { mute: r.mute && { until: r.mute.until, reason: r.mute.reason } } }));
    const done = (await write(ids.map((id) => ({ id, set: { mute: to } }))))?.done ?? [];
    const [first] = done;
    if (!first) return;
    const what = { n: done.length, name: first.name };
    toast(to ? t("rules.muted", { ...what, till: till(to.until) }) : t("rules.unmuted", what), {
      label: t("common.undo"),
      run: () => void back(before.filter((b) => done.some((r) => r.id === b.id))),
    });
  };
  const back = async (sets: Sets, undo = false) => {
    if ((await write(sets, undo))?.done.length) toast(t("rules.undone"));
  };
  const mute = (ids: readonly string[], until: string, reason: string) => setMute(ids, { until, reason });
  const unmute = (ids: readonly string[]) => setMute(ids, null);
  /** Отменить создание: правила ещё никто не видел */
  const undoCreate = async (id: string) => {
    if (await commitDelete([id])) toast(t("rules.undone"));
  };

  const commitDelete = async (ids: readonly string[], label?: string): Promise<boolean> => {
    const items = known()
      .filter((r) => ids.includes(r.id))
      .map(({ id, version }) => ({ id, version }));
    const res = await act(["rules", "schedules", "modes"], () => remove({ items }));
    if (!res) return false;
    const { failed } = res.value;
    if (failed[0]) toast(t("delete.failed", { n: failed.length, reason: problemText({ code: failed[0].code }) }));
    else if (label !== undefined) toast(t("delete.done", { label }));
    const { place, go } = nav.getState();
    const gone = ids.filter((id) => !failed.some((f) => f.id === id));
    if (gone.some((id) => place.app === "rules" && place.option === pageOption({ type: "rule", id })))
      go(pagePlace({ type: "overview" }));
    return gone.length > 0;
  };
  const deleteLater = (ids: readonly string[], label: string) => {
    clearMarks();
    scheduleDelete(ids, label, () => void commitDelete(ids, label));
  };

  return { setMode, mute, unmute, undoCreate, deleteLater };
}
