import { useRef, useState } from "react";
import { useDomains } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { useShownDomains } from "../useSettings";
import { KeyCardView } from "./KeyCardView";
import { cardsOf, issuesOf } from "./model";
import { useLicenses } from "./useLicenses";
import { useWords } from "./useWords";
import { Wizard } from "./Wizard";

/** Открытый мастер: ключ, который меняют, или домен, которому добавляют ключ. */
interface Editing {
  keyId?: string;
  domain?: string;
}

export function Licenses() {
  const t = useT();
  const { can } = useSystem();
  const problem = useProblemText();
  const { data: keys, error, refetch, dataUpdatedAt } = useLicenses();
  const all = useDomains().data;
  const shown = useShownDomains();
  const words = useWords(dataUpdatedAt);
  const [editing, setEditing] = useState<Editing | null>(null);
  const places = useRef(new Map<string, HTMLElement>());
  const cards = keys && all ? cardsOf(keys, all, shown) : [];
  const issues = issuesOf(cards);
  return (
    <>
      <div className="op-where">
        <Icon name="id-card" />
        <span>{t("opt.lic.where")}</span>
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
                  setEditing({});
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
                        <button
                          type="button"
                          className="lk"
                          onClick={() => places.current.get(issue.card.id)?.scrollIntoView({ behavior: "smooth" })}
                        >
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
              onEdit={() => {
                const domain = card.domains[0]?.uid;
                setEditing(card.key ? { keyId: card.id } : domain ? { domain } : {});
              }}
            />
          ))}
          {editing && (
            <Wizard
              {...editing}
              keys={keys}
              domains={all}
              words={words}
              onClose={() => {
                setEditing(null);
              }}
            />
          )}
        </>
      )}
    </>
  );
}
