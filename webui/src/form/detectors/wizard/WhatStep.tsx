import { useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { editWizard, type WizardDraft } from "./draft";
import type { Choice } from "./plan";
import type { WizardPlan } from "./usePlan";

const pickChoice = (key: string) => editWizard((d) => (d.choice === key ? {} : { choice: key, values: {}, zones: {} }));

/** Шаг «Что создать»: один вид детектора. */
export function WhatStep({ draft, plan }: { draft: WizardDraft; plan: WizardPlan }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const locked = draft.camera ? plan.cameras[0] : undefined;
  const words = query.trim().toLocaleLowerCase();
  const found = plan.choices.filter((c) => c.name.toLocaleLowerCase().includes(words));
  const about = (c: Choice) => {
    if (c.option)
      return draft.camera
        ? ""
        : [t("det.wz.able", { n: c.cameras }), c.models.slice(0, 2).join(", ")].filter(Boolean).join(" · ");
    if (c.values["analyticsKind"] === undefined) return "";
    const events = plan.eventsOf(c).map((e) => e.label);
    return events.length ? t("det.wz.events", { names: events.join(", ") }) : t("det.wz.eventsNone");
  };
  const column = (list: Choice[], title: string, note: string, empty: string) =>
    (list.length > 0 || !words) && (
      <div>
        <div className="dc-sec">
          {title}
          <small>{note}</small>
        </div>
        {list.map((choice) => (
          <Row
            key={choice.key}
            choice={choice}
            on={choice.key === draft.choice}
            why={locked ? plan.why(choice, locked) : ""}
            about={about(choice)}
          />
        ))}
        {!list.length && <p className="sub">{plan.ready ? empty : t("common.loading")}</p>}
      </div>
    );
  return (
    <section className="cp-col">
      <input
        type="text"
        className="rl-tpl-q"
        value={query}
        placeholder={t("det.wz.find")}
        aria-label={t("det.wz.find")}
        autoComplete="off"
        onChange={(e) => setQuery(e.target.value)}
      />
      {!found.length && words && <p className="sub">{t("common.nothing")}</p>}
      <div className="cp-scroll dc-what2">
        {column(
          found.filter((c) => !c.option),
          t("det.wz.server"),
          t("det.wz.serverAbout"),
          t("det.wz.serverNone"),
        )}
        {column(
          found.filter((c) => c.option),
          t("det.wz.builtin"),
          t(draft.camera ? "det.wz.builtinOne" : "det.wz.builtinMany"),
          t("det.wz.builtinNone"),
        )}
      </div>
    </section>
  );
}

function Row({ choice: { key, name }, on, why, about }: { choice: Choice; on: boolean; why: string; about: string }) {
  const small = why || about;
  return (
    <label className={why ? "cp-det dc-off" : "cp-det"} title={why || undefined}>
      <input type="radio" name="detChoice" checked={on} disabled={!!why} onChange={() => pickChoice(key)} />
      <span className="cp-det-nm">
        {name}
        {small && <small>{small}</small>}
      </span>
    </label>
  );
}
