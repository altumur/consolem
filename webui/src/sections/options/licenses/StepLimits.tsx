import { useState } from "react";
import type { LicenseKeyFeature } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { checkLimits, usedIn, type LimitNote, type Limits } from "./model";
import type { StepProps } from "./StepDomains";

const TONE = { empty: "e", short: "w", none: "i", sum: "w", rest: "i" } as const;

/** «2 камеры останутся без лицензии». */
export function useLossText() {
  const t = useT();
  return (code: string, n: number) => t("lic.wz.loss", { n, what: code === "cameras" ? code : "other" });
}
/** Что не так с лимитом — словами. */
export function useNoteText(domains: StepProps["domains"]) {
  const t = useT();
  const lossText = useLossText();
  return (note: LimitNote, code: string) => {
    if (note.code === "sum") return t("lic.wz.note.sum", { n: note.by });
    if (note.code === "rest") return t("lic.wz.note.rest", { n: note.n });
    const x = domains.find((d) => d.uid === note.domain)?.name ?? "";
    if (note.code === "short")
      return t("lic.wz.note.short", {
        x,
        used: note.used,
        limit: note.limit,
        loss: lossText(code, note.used - note.limit),
      });
    return t(`lic.wz.note.${note.code}`, { x });
  };
}

/** Сколько лицензий общего пула может взять каждый домен. */
export function StepLimits({ onChange, ...props }: StepProps & { onChange: (limits: Limits) => void }) {
  const t = useT();
  if (props.chosen.length < 2)
    return (
      <div className="nt" role="note">
        {t("lic.wz.oneDomain")}
      </div>
    );
  return (
    <>
      <p className="sub lw-intro">{t("lic.wz.limitsHint")}</p>
      {props.features.map((feature) => (
        <Feature key={feature.code} feature={feature} onChange={onChange} {...props} />
      ))}
    </>
  );
}

function Feature({
  feature,
  keys,
  domains,
  words,
  chosen,
  limits,
  onChange,
}: StepProps & { feature: LicenseKeyFeature; onChange: (limits: Limits) => void }) {
  const t = useT();
  const noteText = useNoteText(domains);
  // Лимит только что сняли с «без лимита»: поле ждёт числа
  const [fresh, setFresh] = useState("");
  const { code, total } = feature;
  const set = (id: string, limit: number | "" | null) => {
    onChange({ ...limits, [code]: { ...limits[code], [id]: limit } });
  };
  const rows = domains
    .filter((d) => chosen.includes(d.uid))
    .map(({ uid, name }) => ({ id: uid, name, used: usedIn(keys, uid, code), limit: limits[code]?.[uid] ?? null }));
  const { sum, unlimited, notes } = checkLimits(total, rows);
  return (
    <div className="lw-feat">
      <div className="lw-fh">
        <b>{words.feature(feature)}</b>
        <span className="sub">{t("lic.wz.inKey", { x: words.total(feature) })}</span>
      </div>
      {rows.map(({ id, name, used, limit }) => (
        <div key={id} className="lw-row">
          <span className="lw-dn">{name}</span>
          <span className="sub lw-used">{t("lic.wz.used", { n: used })}</span>
          <label className="lw-nl">
            <input
              type="checkbox"
              checked={limit === null}
              onChange={(e) => {
                // Лимит, равный занятому, ни одно устройство не лишит лицензии
                setFresh(id);
                set(id, e.target.checked ? null : used);
              }}
            />
            {t("lic.wz.unlimited")}
          </label>
          {limit !== null && (
            <span className="lw-in">
              <span className="sub">{t("lic.wz.atMost")}</span>
              <input
                type="number"
                className="lw-num"
                autoFocus={fresh === id}
                onFocus={(e) => {
                  if (fresh === id) e.target.select();
                }}
                onBlur={() => setFresh("")}
                min={0}
                max={total ?? undefined}
                aria-label={t("lic.wz.limitOf", { x: name, feature: words.feature(feature) })}
                value={limit}
                onChange={(e) => {
                  const { value } = e.target;
                  set(id, value === "" ? "" : Math.max(0, Math.trunc(Number(value))));
                }}
              />
            </span>
          )}
        </div>
      ))}
      <div className="lw-live">
        <div className="lw-tot">
          {t("lic.wz.sum")} <b>{sum}</b> {t("lic.wz.sumOf", { total: words.total(feature) })}
          {unlimited > 0 && ` · ${t("lic.wz.unlimitedCount", { n: unlimited })}`}
        </div>
        {notes.length > 0 && (
          <ul className="lw-w">
            {notes.map((note) => {
              const text = noteText(note, code);
              return (
                <li key={text} className={`lw-w-${TONE[note.code]}`}>
                  {text}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
