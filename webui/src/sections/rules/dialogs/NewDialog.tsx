import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import type { RuleContent } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { referenceQuery } from "../../../core/kinds/queries";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { useTemplates } from "../templates";
import { usePage } from "../view";
import { Option } from "./Options";

type Start = RuleContent["start"];
const FIND_FROM = 8;

/** «Новое правило»: как запускается, потом — с нуля или по шаблону. */
export function NewDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { open } = usePage();
  const { data: reference } = useQuery(referenceQuery);
  const starts = (["event", "schedule", "manual"] as const).filter((s) => reference?.ruleStarts.includes(s));
  const [picked, setPicked] = useState<Start | null>(null);
  const start = picked ?? starts[0] ?? "event";
  const [step, setStep] = useState<"start" | "template">("start");
  const [template, setTemplate] = useState("");
  const [q, setQ] = useState("");
  const all = useTemplates().filter((x) => x.start === start);
  const has = (x: { name: string; sub: string }) => `${x.name} ${x.sub}`.toLowerCase().includes(q.trim().toLowerCase());
  const shown = all.filter(has);
  const create = () => {
    onClose();
    open({ type: "new", start, from: template });
  };
  return (
    <Dialog
      wide
      title={t("rules.new")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          {step === "start" ? (
            <Button primary onClick={() => setStep("template")}>
              {t("rules.new.next")}
            </Button>
          ) : (
            <>
              <Button onClick={() => setStep("start")}>{t("common.back")}</Button>
              <Button primary onClick={create}>
                {t("rules.new.create")}
              </Button>
            </>
          )}
        </>
      }
    >
      <p className="sub">{t(`rules.new.${step}`)}</p>
      {step === "start" ? (
        <div className="rl-opts" role="radiogroup" aria-label={t("rules.new.start")}>
          {starts.map((s) => (
            <Option
              key={s}
              name="start"
              on={s === start}
              title={t(`rules.start.${s}`)}
              sub={t(`rules.start.${s}.sub`)}
              onPick={() => {
                setPicked(s);
                setTemplate("");
                setQ("");
              }}
            />
          ))}
        </div>
      ) : (
        <>
          {all.length >= FIND_FROM && (
            <input
              type="text"
              className="rl-tpl-q"
              placeholder={t("rules.new.find")}
              aria-label={t("rules.new.find")}
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          )}
          <div className="rl-opts rl-opts-2" role="radiogroup" aria-label={t("rules.new.template")}>
            <Option
              name="template"
              on={template === ""}
              title={t("rules.new.blank")}
              sub={t("rules.new.blank.sub")}
              onPick={() => setTemplate("")}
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
                  onPick={() => setTemplate(x.id)}
                />
              </Fragment>
            ))}
            {!shown.length && q.trim() && <p className="sub rl-tpl-none">{t("common.nothing")}</p>}
          </div>
          <p className="sub">{t("rules.new.hint")}</p>
        </>
      )}
    </Dialog>
  );
}
