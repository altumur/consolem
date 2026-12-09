import { useEffect, useRef, useState } from "react";
import { chooseDomain, useDomains } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNav } from "../../../core/nav/nav";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Icon } from "../../../ui/Icon";
import { useShownDomains } from "../useSettings";
import {
  beginWizard,
  forgetLanded,
  hasWork,
  isStale,
  landOn,
  resumeWizard,
  useKeyWizard,
  type Target,
} from "./draft";
import { KeyCardView } from "./KeyCardView";
import { cardsOf, issuesOf } from "./model";
import { useLicenses } from "./useLicenses";
import { useWords } from "./useWords";

/** «Ключи: 3 · Домены: 4» под заголовком. */
export function LicensesHead() {
  const t = useT();
  const keys = useLicenses().data;
  const all = useDomains().data ?? [];
  const shown = useShownDomains();
  if (!keys) return null;
  const n = cardsOf(keys, all, shown).filter((c) => c.key).length;
  const where = shown.length > 1 ? t("lic.headDomains", { n: shown.length }) : (shown[0]?.name ?? "");
  return <p className="sub">{t("lic.head", { keys: n, where })}</p>;
}

export function Licenses() {
  const t = useT();
  const { can } = useSystem();
  const problem = useProblemText();
  const { data: keys, error, refetch, dataUpdatedAt } = useLicenses();
  const all = useDomains().data;
  const shown = useShownDomains();
  const words = useWords(dataUpdatedAt);
  const [replacing, setReplacing] = useState<Target | null>(null);
  const places = useRef(new Map<string, HTMLElement>());
  const cards = keys && all ? cardsOf(keys, all, shown) : [];
  const issues = issuesOf(cards);
  const linked = useNav((s) => s.place.licenseKey);
  const flash = useNav((s) => s.flash);
  // К ключу ведут строка «Требует внимания» и сохранённый мастер: прокрутить и мигнуть, как в старой
  const { draft, landed } = useKeyWizard();
  useEffect(() => {
    if (landed.id) places.current.get(landed.id)?.scrollIntoView({ behavior: "smooth" });
  }, [landed]);
  useEffect(() => forgetLanded, []);
  // Пришли по ссылке на ключ: прокрутить к нему, когда он прочитан
  const ready = cards.length > 0;
  useEffect(() => {
    if (linked !== undefined && ready) places.current.get(linked)?.scrollIntoView({ behavior: "smooth" });
  }, [linked, flash, ready]);
  const begin = (target: Target) => beginWizard(target, all ?? [], can("uploadFile") ? "file" : "serial");
  // Есть незавершённое: то же место — продолжаем, другое — спрашиваем
  const start = (target: Target) => {
    if (!draft || isStale(draft, keys ?? []) || !hasWork(draft, keys ?? [])) begin(target);
    else if (draft.keyId === (target.key?.id ?? null)) resumeWizard();
    else setReplacing(target);
  };
  return (
    <>
      <div className="op-where">
        <Icon name="id-card" />
        <span>{t("opt.lic.where")}</span>
        {shown.length === 1 && (
          <button type="button" className="lk lk-act" onClick={() => chooseDomain(null)}>
            {t("rail.allDomains")}
          </button>
        )}
      </div>
      {!can("listLicenseKeys") ? (
        <div className="nt" role="note">
          {t("lic.hidden")}
        </div>
      ) : error ? (
        <div className="nt err" role="alert">
          {t("lic.failed")} {problem(error)}{" "}
          <button type="button" className="lk lk-act" onClick={() => void refetch()}>
            {t("common.retry")}
          </button>
        </div>
      ) : !keys || !all ? (
        <p className="sub" role="status">
          {t("lic.loading")}
        </p>
      ) : (
        <>
          {can("createLicenseKey") && (
            <div className="lic-tools">
              <Button
                primary
                small
                onClick={() => {
                  start({});
                }}
              >
                <Icon name="plus" />
                {t("lic.add")}
              </Button>
            </div>
          )}
          {!keys.length && (
            <div className="nt" role="note">
              {t("opt.lic.none")}
            </div>
          )}
          {issues.length > 0 ? (
            <div className="card lic-att">
              <div className="ch">{t("lic.attention", { n: issues.length })}</div>
              <div className="cb">
                <ul className="lic-iss">
                  {issues.map((issue) => {
                    const text = words.issue(issue);
                    return (
                      <li key={text} className={`lic-l${String(issue.level)}`}>
                        <button type="button" className="lk" onClick={() => landOn(issue.card.id)}>
                          {text}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          ) : (
            <p className="sub">{t("lic.fine")}</p>
          )}
          {cards.map((card) => (
            <KeyCardView
              key={card.id}
              ref={(el) => {
                if (el) places.current.set(card.id, el);
                else places.current.delete(card.id);
              }}
              card={card}
              words={words}
              flash={landed.id === card.id ? landed.n : landed.n === 0 && linked === card.id ? flash : 0}
              onEdit={() => {
                start(card.key ? { key: card.key } : { domain: card.domains[0]?.uid });
              }}
            />
          ))}
          {replacing && (
            <Confirm
              title={t("lic.wz.unfinished")}
              action={t("lic.wz.restart")}
              cancel={t("lic.wz.keep")}
              warn={t("lic.wz.restartText")}
              onConfirm={() => begin(replacing)}
              onClose={() => setReplacing(null)}
            >
              {`${t("lic.wz.dock")}: ${keys.find((k) => k.id === draft?.keyId)?.serial ?? t("lic.wz.newShort")}`}
            </Confirm>
          )}
        </>
      )}
    </>
  );
}
