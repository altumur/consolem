import { useEffect, useState } from "react";
import { createRule, putSchedule } from "../../core/api/gen/contract";
import type { Rule, RuleContent } from "../../core/api/gen/contract.schemas";
import { ifMatch } from "../../core/api/request";
import { useT } from "../../core/i18n/I18n";
import { nav } from "../../core/nav/nav";
import { useQueryClient } from "@tanstack/react-query";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { TestDialog } from "./dialogs/TestDialog";
import { ConfigTab } from "./editor/ConfigTab";
import { RuleFoot } from "./editor/RuleFoot";
import { useSave } from "./editor/useSave";
import { emptyRule } from "./model";
import { PageHead } from "./parts";
import { PassportTab } from "./PassportTab";
import { rulesQuery } from "../../core/rules";
import { schedulesQuery } from "../../core/schedules";
import { SCHEDULE_KEYS, useAct } from "./queries";
import { writeOf } from "./schedule/math";
import { Summary } from "./RulePage";
import { forUnit, startWith, useTemplates } from "./templates";
import { pagePlace } from "../../core/nav/rulesPage";
import { useRuleActions } from "./useRuleActions";
import { view } from "./view";
import { useRuleWords } from "./words";

interface Props {
  start: RuleContent["start"];
  template: string;
  /** Правило, которое дублируют */
  copy: RuleContent | undefined;
  /** Объект, из карточки которого завели правило */
  unit: string | undefined;
}
/** Новое правило: черновик, на сервере появится по «Применить». */
export function NewRulePage({ start, template, copy, unit }: Props) {
  const t = useT();
  const client = useQueryClient();
  const { can, kinds } = useSystem();
  const templates = useTemplates();
  const [blank] = useState(() => emptyRule(start, t("rules.newName")));
  const [content, setContent] = useState<RuleContent>(() => {
    if (copy) return { ...copy, name: t("rules.copyName", { name: copy.name }), ...OFF };
    const tpl = templates.find((x) => x.id === template);
    if (tpl) return forUnit({ ...blank, name: tpl.name, ...tpl.content }, unit);
    return unit ? { ...blank, ...startWith(template, kinds, unit) } : blank;
  });
  const [tab, setTab] = useState<"cfg" | "pass">("cfg");
  const [plan, setPlan] = useState(false);
  const [testing, setTesting] = useState(false);
  const { save, error, clearError } = useSave();
  const act = useAct();
  const { undoCreate } = useRuleActions();
  const words = useRuleWords([content]);
  const edit = (next: RuleContent) => {
    clearError();
    setContent(next);
  };
  // Расписания «только здесь» завели раньше правила: теперь у них есть владелец
  const ownSchedules = async ({ id, conditions }: Rule) => {
    const mine = view.getState().ownSchedules.filter((s) => conditions.some((c) => c.scheduleId === s));
    for (const s of client.getQueryData(schedulesQuery.queryKey) ?? [])
      if (mine.includes(s.id))
        await act(SCHEDULE_KEYS, () =>
          putSchedule(s.id, { ...writeOf(s), owner: { kind: "rule", id } }, ifMatch(s.version)),
        );
  };
  const submit = async () => {
    const saved = await save(() => createRule(content));
    setPlan(false);
    if (!saved) return;
    client.setQueryData(rulesQuery.queryKey, (list) => list && [...list.filter((r) => r.id !== saved.id), saved]);
    await ownSchedules(saved);
    nav.setState({ guard: null });
    nav.getState().go(pagePlace({ type: "rule", id: saved.id }));
    toast(t("rules.created", { name: saved.name }), {
      label: t("common.undo"),
      run: () => void undoCreate(saved.id),
    });
  };
  useEffect(() => () => view.setState({ ownSchedules: [] }), []);
  useEffect(() => {
    view.setState({ draft: { id: null, name: content.name, start: content.start } });
    return () => view.setState({ draft: null });
  }, [content.name, content.start]);
  return (
    <>
      <PageHead
        title={content.name || t("rules.newName")}
        sub={<Summary text={words.summary(content)} />}
        actions={
          can("testRule") && (
            <Button small title={t("rules.test.hint")} onClick={() => setTesting(true)}>
              {t("rules.test")}
            </Button>
          )
        }
      >
        <div className="tabs" role="tablist">
          {(["cfg", "pass"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === tab}
              className={id === tab ? "tab on" : "tab"}
              onClick={() => setTab(id)}
            >
              {t(`rules.tab.${id}`)}
            </button>
          ))}
        </div>
      </PageHead>
      <div className="sc">
        {error?.place === "rule" && (
          <div className="nt err" role="alert">
            {error.text}
          </div>
        )}
        {tab === "cfg" ? (
          <ConfigTab content={content} rule={null} words={words} error={error} onChange={edit} />
        ) : (
          <PassportTab content={content} rule={null} error={error} onChange={edit} />
        )}
      </div>
      <RuleFoot
        was={blank}
        content={content}
        words={words}
        open={plan}
        onOpen={setPlan}
        onReset={() => {
          clearError();
          setContent(blank);
        }}
        onApply={submit}
        creating
      />
      {testing && <TestDialog ruleId={null} content={content} drafted fires={[]} onClose={() => setTesting(false)} />}
    </>
  );
}
// Новое правило само не запускается, пока его не включат
const OFF = { enabled: false, logOnly: false, logOnlySince: null };
