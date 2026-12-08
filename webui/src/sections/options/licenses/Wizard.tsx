import { useMutation } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import type { LicenseKey, Unit } from "../../../core/api/gen/contract.schemas";
import { chooseDomain, useDomainChoice } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { Icon } from "../../../ui/Icon";
import { activate, EMPTY_SOURCE, isReady, StepKey, type Source } from "./StepKey";
import { DetachConfirm } from "./Confirms";
import { cardOf, limitsOf, patchOf, type Limits } from "./model";
import { StepDomains } from "./StepDomains";
import { StepLimits } from "./StepLimits";
import { StepReview } from "./StepReview";
import { useErrorText } from "./useErrorText";
import { useKeyChanges } from "./useLicenses";
import { productOf, type Words } from "./useWords";

const STEPS = ["key", "domains", "limits", "review"] as const;

interface Props {
  keyId?: string;
  /** Домен, которому добавляют ключ */
  domain?: string;
  keys: readonly LicenseKey[];
  domains: readonly Unit[];
  words: Words;
  onClose: () => void;
}
/** Ключ → домены → лимиты → проверка. Новый ключ сервер активирует на первом шаге: только тогда известно, что в нём. */
export function Wizard({ keyId, domain, keys, domains, words, onClose }: Props) {
  const t = useT();
  const { can } = useSystem();
  const errorText = useErrorText();
  const choice = useDomainChoice();
  const { write, refresh } = useKeyChanges();
  const [added, setAdded] = useState<LicenseKey | null>(null);
  // Версия — с которой начали: чужая правка ключа за это время не пропадёт молча
  const [opened] = useState(() => keys.find((k) => k.id === keyId));
  const key = added ?? opened ?? null;
  const visible = (ids: readonly string[]) => ids.filter((id) => domains.some((d) => d.uid === id));
  const [step, setStep] = useState(keyId ? 1 : 0);
  const [source, setSource] = useState<Source>({
    ...EMPTY_SOURCE,
    way: can("uploadFile") ? "file" : "serial",
    domain: domain ?? domains[0]?.uid ?? "",
  });
  const [chosen, setChosen] = useState(() => (key ? visible(key.domainIds) : domain ? [domain] : []));
  const [limits, setLimits] = useState<Limits>(() => (key ? limitsOf(key) : {}));
  const [asking, setAsking] = useState(false);
  const adding = useMutation({
    mutationFn: () => activate(source),
    onSuccess: async (next) => {
      await refresh();
      setAdded(next);
      setStep(1);
      if (source.way === "offline") setChosen((list) => [...new Set([...list, source.domain])]);
    },
  });

  const features = key ? cardOf(key, domains).features.filter((f) => f.total !== 0) : [];
  const bad = chosen.length > 1 && features.some((f) => chosen.some((id) => limits[f.code]?.[id] === ""));
  const reachable = (i: number) => i === 0 || (!!key && (i === 1 || (chosen.length > 0 && (i === 2 || !bad))));
  const activating = step === 0 && !key;
  const last = step === STEPS.length - 1;
  const busy = adding.isPending || write.isPending;
  const error = activating ? adding.error : write.error;
  const why =
    activating && !isReady(source) && source.way !== "free"
      ? t(`lic.wz.need.${source.way}`)
      : step === 1 && !chosen.length
        ? t("lic.wz.need.domain")
        : step === 2 && bad
          ? t("lic.wz.need.limit")
          : "";
  const removed = key ? visible(key.domainIds).filter((id) => !chosen.includes(id)) : [];
  const save = () => {
    if (!key) return;
    const patch = patchOf(key, domains, chosen, limits);
    write.mutate(
      { key, patch, done: t("lic.wz.saved", { x: key.serial }) },
      {
        onSuccess: () => {
          if (choice !== null && !chosen.includes(choice)) chooseDomain(null);
          onClose();
        },
      },
    );
  };
  const next = () => {
    if (activating) adding.mutate();
    else if (!last) setStep(step + 1);
    else if (removed.length) setAsking(true);
    else save();
  };
  const props = { keys, domains, words, chosen, limits, features };
  return (
    <>
      <Dialog
        wide
        title={key && !added ? t("lic.wz.title", { x: key.serial }) : t("lic.wz.new")}
        onClose={onClose}
        foot={
          <>
            <Button onClick={onClose}>{t("common.cancel")}</Button>
            <span className="tfoot-gap" />
            <span className="dc-sum">
              {why ? (
                <span className="lic-warn">{why}</span>
              ) : (
                [key ? productOf(key) : t("lic.wz.new"), chosen.length > 0 && t("lic.domains", { n: chosen.length })]
                  .filter(Boolean)
                  .join(" · ")
              )}
            </span>
            {step > 0 && (
              <Button
                onClick={() => {
                  setStep(step - 1);
                }}
              >
                {t("common.back")}
              </Button>
            )}
            <Button
              primary
              busy={busy}
              disabled={activating ? !isReady(source) : !reachable(Math.min(step + 1, STEPS.length - 1))}
              onClick={next}
            >
              {t(activating ? "lic.wz.activate" : last ? "lic.wz.save" : "lic.wz.next")}
            </Button>
          </>
        }
      >
        <div className="dc-steps">
          {STEPS.map((id, i) => (
            <Fragment key={id}>
              {i > 0 && <span className="dc-st-sep" />}
              <button
                type="button"
                className={i === step ? "dc-st on" : "dc-st"}
                disabled={!reachable(i)}
                aria-current={i === step ? "step" : undefined}
                onClick={() => {
                  setStep(i);
                }}
              >
                <span className="cp-step">{i < step ? <Icon name="check" size={11} /> : i + 1}</span>
                {t(`lic.wz.step.${id}`)}
              </button>
            </Fragment>
          ))}
        </div>
        {step === 0 && (
          <StepKey
            licenseKey={key}
            isNew={!!added}
            domains={domains}
            words={words}
            busy={busy}
            source={source}
            onChange={(values) => {
              adding.reset();
              setSource((s) => ({ ...s, ...values }));
            }}
          />
        )}
        {step === 1 && <StepDomains {...props} licenseKey={key} onChange={setChosen} />}
        {step === 2 && <StepLimits {...props} onChange={setLimits} />}
        {step === 3 && key && <StepReview {...props} licenseKey={key} removed={removed} onStep={setStep} />}
        {error && (
          <p className="lw-err" role="alert">
            {errorText(error)}
          </p>
        )}
      </Dialog>
      {asking && key && (
        <DetachConfirm
          card={cardOf(key, domains)}
          ids={removed}
          words={words}
          action={t("lic.wz.saveDetach")}
          onConfirm={save}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
    </>
  );
}
