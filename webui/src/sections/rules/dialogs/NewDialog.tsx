import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { seedTemplate } from "../../../core/nav/newRule";
import { nav } from "../../../core/nav/nav";
import { referenceQuery } from "../../../core/kinds/queries";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Icon } from "../../../ui/Icon";
import { WizardWindow } from "../../../ui/WizardWindow";
import { useTemplates } from "../templates";
import { askDraft, editNewRule, openDialog, usePage, useView, view, type NewRule } from "../view";
import { Option } from "./Options";

const FIND_FROM = 8;
const STEPS = ["start", "template"] as const;

function useNewRule() {
  const { data: reference } = useQuery(referenceQuery);
  const draft = useView((s) => s.newRule);
  const starts = (["event", "schedule", "manual"] as const).filter((s) => reference?.ruleStarts.includes(s));
  const first = starts[0] ?? "event";
  const now: NewRule = { step: "start", start: first, template: "", q: "", seed: null, ...draft };
  const { seed } = now;
  // Что подставила сама консоль, не в счёт
  const began = seed
    ? now.template !== seedTemplate(seed) || now.start !== seed.start
    : now.step !== "start" || now.template !== "" || now.start !== first;
  return { starts, now, started: began };
}

/** «Новое правило»: как запускается, потом — с нуля или по шаблону. Закрытое окно помнит выбранное. */
export function NewDialog() {
  const t = useT();
  const { open } = usePage();
  const { starts, now, started } = useNewRule();
  const { step, start, template, q, seed } = now;
  const [dropping, setDropping] = useState(false);
  const all = useTemplates().filter((x) => x.start === start);
  const has = (x: { name: string; sub: string }) => `${x.name} ${x.sub}`.toLowerCase().includes(q.trim().toLowerCase());
  const shown = all.filter(has);
  const stop = () => {
    view.setState({ newRule: {} });
    openDialog(null);
  };
  const cancel = () => {
    stop();
    if (seed?.back) nav.getState().go(seed.back, { link: true });
  };
  const create = () => {
    openDialog(null);
    askDraft(() => {
      stop();
      view.setState((s) => ({ newRun: s.newRun + 1 }));
      // Событие объекта годится только правилу с тем же запуском
      const unit = seed && (template || start === seed.start) ? seed.unit : undefined;
      open({ type: "new", start, from: template || (unit ? seed?.from : "") || "", ...(unit && { unit }) });
    });
  };
  const templateName = all.find((x) => x.id === template)?.name ?? t("rules.new.blank");
  const isLast = step === "template";
  return (
    <>
      <WizardWindow
        title={t("rules.new")}
        steps={STEPS.map((id) => ({ id, label: t(`rules.new.${id}`), reach: true }))}
        current={step}
        onStep={(id) => editNewRule({ step: id === "start" ? "start" : "template" })}
        note=""
        className="wz-m wz-rule"
        closeLabel={t("rules.new.close")}
        onClose={started ? () => openDialog(null) : cancel}
        foot={
          <>
            <Button onClick={started ? () => setDropping(true) : cancel}>{t("common.cancel")}</Button>
            <span className="tfoot-gap" />
            <span className="dc-sum">
              {[t(`rules.start.${start}`), isLast && templateName].filter(Boolean).join(" · ")}
            </span>
            {isLast && <Button onClick={() => editNewRule({ step: "start" })}>{t("common.back")}</Button>}
            <Button primary onClick={isLast ? create : () => editNewRule({ step: "template" })}>
              {t(isLast ? "rules.new.create" : "rules.new.next")}
            </Button>
          </>
        }
      >
        <section className="cp-col">
          <div className="cp-scroll wz-scroll">
            {seed?.note && <div className="nt">{t(seed.note)}</div>}
            {isLast ? (
              <>
                {all.length >= FIND_FROM && (
                  <input
                    type="text"
                    className="rl-tpl-q"
                    placeholder={t("rules.new.find")}
                    aria-label={t("rules.new.find")}
                    autoComplete="off"
                    value={q}
                    onChange={(e) => editNewRule({ q: e.target.value })}
                  />
                )}
                <div className="rl-opts rl-opts-2" role="radiogroup" aria-label={t("rules.new.template")}>
                  <Option
                    name="template"
                    on={template === ""}
                    title={t("rules.new.blank")}
                    sub={t("rules.new.blank.sub")}
                    onPick={() => editNewRule({ template: "" })}
                  />
                  {shown.map((x, i) => (
                    <Fragment key={x.id}>
                      {x.group && x.group !== shown[i - 1]?.group && (
                        <div className="rl-tpl-g">{t(`rules.tplGroup.${x.group}`)}</div>
                      )}
                      <Option
                        name="template"
                        on={template === x.id}
                        title={x.name}
                        sub={x.sub}
                        onPick={() => editNewRule({ template: x.id })}
                      />
                    </Fragment>
                  ))}
                  {!shown.length && q.trim() && <p className="sub rl-tpl-none">{t("common.nothing")}</p>}
                </div>
                <p className="sub">{t("rules.new.hint")}</p>
              </>
            ) : (
              <div className="rl-opts" role="radiogroup" aria-label={t("rules.new.start")}>
                {starts.map((s) => (
                  <Option
                    key={s}
                    name="start"
                    on={s === start}
                    title={t(`rules.start.${s}`)}
                    sub={t(`rules.start.${s}.sub`)}
                    onPick={() => editNewRule({ start: s, template: "", q: "" })}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </WizardWindow>
      {dropping && (
        <Confirm
          title={t("wizard.drop")}
          action={t("wizard.dropAction")}
          onConfirm={cancel}
          onClose={() => setDropping(false)}
        >
          {t("rules.new.lost")}
        </Confirm>
      )}
    </>
  );
}

/** Незаконченное новое правило: продолжить или бросить. */
export function NewDock() {
  const t = useT();
  const { now, started } = useNewRule();
  if (!started) return null;
  return (
    <div className="wz-docks">
      <div className="dc-dock" role="status">
        <span className="dc-dock-t">
          <b>{t("rules.new")}</b>
          <small>
            {`${t("det.wz.dockStep", {
              n: STEPS.indexOf(now.step) + 1,
              total: STEPS.length,
              step: t(`rules.new.${now.step}`),
            })} · ${t(`rules.start.${now.start}`)}`}
          </small>
        </span>
        <Button small primary onClick={() => openDialog({ type: "new" })}>
          {t("det.wz.continue")}
        </Button>
        <Button
          small
          className="btn-icon"
          aria-label={t("wizard.dropAction")}
          onClick={() => view.setState({ newRule: {} })}
        >
          <Icon name="x" />
        </Button>
      </div>
    </div>
  );
}
