import { useT } from "../../core/i18n/I18n";
import { setLanguage, useLanguage } from "../../core/i18n/language";
import { LANGUAGES } from "../../core/i18n/languages";
import type { PageId } from "./pages";
import { SettingRow } from "./SettingRow";
import { SETTINGS } from "./settings";
import { useDomainSchema, usePolicy, useShownDomains } from "./useSettings";
import { declared } from "./values";
import { Where } from "./Where";

/** Страница опций домена. target — опция, к которой пришли. */
export function SettingsPage({ page, target }: { page: PageId; target: string | undefined }) {
  const t = useT();
  const policy = usePolicy();
  const schema = useDomainSchema();
  const domains = useShownDomains();
  if (!domains.length) return null;
  const settings = SETTINGS.filter((s) => s.page === page).flatMap((s) => declared(s, schema, policy) ?? []);
  const cards = [...new Set(settings.map((s) => s.card))];
  return (
    <>
      <Where />
      {cards.map((card) => (
        <div key={card} className="card">
          <div className="ch">{t(card)}</div>
          <div className="cb">
            <div className="op-list">
              {settings
                .filter((s) => s.card === card)
                .map((s) => (
                  <SettingRow key={s.id} setting={s} flash={s.id === target} />
                ))}
            </div>
          </div>
        </div>
      ))}
      {page === "sec" && policy && <p className="sub">{t("opt.policyNote")}</p>}
      {page === "mail" && (
        <>
          <p className="sub">{t("opt.mailNote")}</p>
          <p className="sub">{t("opt.mailSmtp")}</p>
        </>
      )}
    </>
  );
}

/** Язык — только в этом браузере. */
export function LanguagePage() {
  const t = useT();
  const language = useLanguage();
  return (
    <>
      <Where place />
      <div className="card">
        <div className="ch">{t("rail.language")}</div>
        <div className="cb">
          <div className="op-list">
            <label className="op-row">
              <span className="op-l">
                <span className="op-lb">{t("opt.language")}</span>
              </span>
              <span className="op-c">
                <select
                  value={language}
                  onChange={(e) => {
                    setLanguage(e.target.value);
                  }}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          </div>
        </div>
      </div>
    </>
  );
}
