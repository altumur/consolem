import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createAction } from "../../../core/api/action";
import { createOperation, createRule, getRule, putRule } from "../../../core/api/gen/contract";
import type { Operation, OperationRequest } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { meQuery } from "../../../core/kinds/queries";
import { useNav } from "../../../core/nav/nav";
import { track } from "../../../core/ops/queue";
import { toast } from "../../../ui/toasts";
import { dropWizard, type WizardDraft } from "./draft";
import { bodyOf } from "./plan";
import { ruleOf, withCameras } from "./rules";
import type { WizardPlan } from "./usePlan";

const RULE_WORD = { record: "det.wz.ruleRecord", alarm: "det.wz.ruleAlarm", custom: "det.wz.ruleOwn" } as const;
/** «Создать»: детекторы — одной операцией, правила — следом. */
export function useCreate() {
  const t = useT();
  const client = useQueryClient();
  const problemText = useProblemText();
  const go = useNav((s) => s.go);
  const [busy, setBusy] = useState(false);
  const [start] = useState(() => createAction<OperationRequest, Operation>((body) => createOperation(body)));
  const openRules = { label: t("det.wz.openRules"), run: () => go({ app: "rules" }, { link: true }) };

  const makeRules = async ({ rule }: WizardDraft, { choice, events, fit, withRules }: WizardPlan) => {
    if (!choice || !withRules || rule.mode === "none") return;
    const cameras = fit.map((c) => c.uid);
    if (rule.mode === "add") {
      if (!rule.pick) return;
      const now = await getRule(rule.pick);
      const next = withCameras(now, events, cameras);
      if (!next) {
        toast(t("det.wz.ruleHas"));
        return;
      }
      await putRule(now.id, next, ifMatch(now.version));
      toast(t("det.wz.ruleAdded", { name: now.name }), openRules);
      return;
    }
    const { login } = await client.query({ ...meQuery, staleTime: "static" });
    const word = t(RULE_WORD[rule.mode]);
    for (const { event, match, label } of events) {
      // Событий несколько — в имени ещё и событие, иначе правила не различить
      const what = events.length > 1 ? `${choice.name}: ${label}` : choice.name;
      const name = t("det.wz.ruleName", { what, word });
      const kind = fit[0]?.kind ?? "";
      await createRule(ruleOf({ name, owner: login, kind, event: { event, match }, cameras }, rule));
    }
    toast(t("det.wz.rulesMade", { n: events.length }), openRules);
  };

  const create = async (draft: WizardDraft, plan: WizardPlan) => {
    const { choice, fit, kind } = plan;
    if (!choice || busy) return;
    setBusy(true);
    try {
      const operation = await start({
        items: fit.map((c) => ({ uid: c.uid, createUnit: bodyOf(choice, kind.kind, c, draft) })),
        expectedVersions: {},
        wait: true,
      });
      dropWizard();
      // Событие правила стоит на камере: ждать создания детекторов ему незачем
      makeRules(draft, plan)
        .catch((e: unknown) => toast(problemText(e)))
        .finally(() => void client.invalidateQueries({ queryKey: ["rules"] }));
      const names = new Map(fit.map((c) => [c.uid, c.name]));
      const { ok, failed } = await track(t("det.wz.title"), operation, names);
      toast(failed ? t("det.wz.partly", { ok, failed }) : t("det.wz.made", { n: ok }));
      void client.invalidateQueries({ queryKey: ["tree"] });
      for (const { uid } of fit) void client.invalidateQueries({ queryKey: ["unit", uid] });
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, create };
}
