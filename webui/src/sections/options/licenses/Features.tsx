import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { listLicenses } from "../../../core/api/gen/contract";
import type { License, LicenseKeyFeature } from "../../../core/api/gen/contract.schemas";
import { chooseDomain } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNav } from "../../../core/nav/nav";
import { useNames } from "../../../form/RefField";
import { setStatus } from "../../../tree/filter";
import { useShownDomains } from "../useSettings";
import { isOver, shareOf, type KeyCard } from "./model";
import { ownersKey } from "./useLicenses";
import type { Words } from "./useWords";

/** Функции ключа: сколько занято и кем. */
export function Features({ card, words }: { card: KeyCard; words: Words }) {
  const t = useT();
  const { can } = useSystem();
  const go = useNav((s) => s.go);
  const [open, setOpen] = useState<readonly string[]>([]);
  const shared = card.domains.length > 1;
  const showCameras = (over: boolean) => {
    const [first] = card.domains;
    if (!first) return;
    chooseDomain(shared ? null : first.uid);
    setStatus(over ? "license" : null);
    go({ app: "hw", node: first.uid, tab: "gen" }, { link: true });
  };
  return (
    <table className="lic-tb">
      <colgroup>
        {[1, 2, 3, 4, 5].map((n) => (
          <col key={n} className={`lic-c${String(n)}`} />
        ))}
      </colgroup>
      <tbody>
        <tr>
          <th>{t("lic.col.feature")}</th>
          <th>{t(shared ? "lic.col.takenBy" : "lic.col.taken")}</th>
          <th className="lic-num">{t("lic.col.count")}</th>
          <th className="lic-num">{t("lic.col.free")}</th>
          <th />
        </tr>
        {card.features.map((feature) => {
          const { code, used, total } = feature;
          const over = isOver(feature);
          const free = total === null ? null : total - used;
          const bar = <Bar card={card} feature={feature} words={words} />;
          return (
            <Fragment key={code}>
              <tr className={over ? "lic-over" : undefined}>
                <td title={words.feature(feature)}>
                  {words.feature(feature)}
                  <div className="lic-nbar">{bar}</div>
                </td>
                <td>{bar}</td>
                <td className="lic-num">
                  <b>{used}</b> {t("lic.ofTotal", { total: words.total(feature) })}
                </td>
                <td className="lic-num" data-h={free !== null && free < 0 ? "" : t("lic.freeShort")}>
                  {free === null ? (
                    "—"
                  ) : free < 0 ? (
                    <span className="lic-neg">{t("lic.short", { n: -free })}</span>
                  ) : (
                    free
                  )}
                </td>
                <td>
                  {code === "cameras" && card.domains.length ? (
                    <button
                      type="button"
                      className="lk lk-act"
                      onClick={() => {
                        showCameras(over);
                      }}
                    >
                      {over ? t("lic.withoutLink", { n: -(free ?? 0) }) : t("lic.showCameras")}
                    </button>
                  ) : !used ? (
                    <span className="sub">{t("lic.unused")}</span>
                  ) : (
                    can("listLicenses") && (
                      <button
                        type="button"
                        className="lk lk-act"
                        aria-expanded={open.includes(code)}
                        onClick={() => {
                          setOpen(open.includes(code) ? open.filter((x) => x !== code) : [...open, code]);
                        }}
                      >
                        {t("lic.who", { n: used })}
                      </button>
                    )
                  )}
                </td>
              </tr>
              {open.includes(code) && (
                <tr className="lic-own">
                  <td />
                  <td colSpan={4}>
                    <Owners card={card} code={code} />
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

/** Пул ключа: у каждого домена свой отрезок, превышение — за красной чертой. */
function Bar({ card, feature, words }: { card: KeyCard; feature: LicenseKeyFeature; words: Words }) {
  const t = useT();
  const shown = useShownDomains();
  const { used, total } = feature;
  const { domains } = card;
  const over = total !== null && used > total;
  const tone = domains.length > 1 ? "dom" : over ? "err" : total !== null && used >= total * 0.9 ? "warn" : "ok";
  const base = Math.max(total ?? used, used) || 1;
  const shares = domains.map((domain, i) => ({ domain, i, ...shareOf(feature, domain.uid) }));
  const all = domains.every((d) => shown.includes(d));
  const label = t("lic.of", { used, total: words.total(feature) });
  return (
    <div
      className={`lic-bar lic-bar-${tone}`}
      role="img"
      aria-label={
        domains.length > 1 ? `${shares.map((s) => `${s.domain.name} ${String(s.used)}`).join(", ")}; ${label}` : label
      }
    >
      {shares.map(
        ({ domain, i, used: own, limit }) =>
          own > 0 && (
            <span
              key={domain.uid}
              className={`lic-seg${String(i % 4)}${!shown.includes(domain) ? " lic-dim" : all ? "" : " lic-hl"}`}
              style={{ width: `${String((own / base) * 100)}%` }}
              title={`${domain.name}: ${limit === null ? String(own) : t("lic.ofLimit", { used: own, limit })}`}
            />
          ),
      )}
      {over && (
        <i
          className="lic-lim"
          style={{ insetInlineStart: `${String((total / base) * 100)}%` }}
          title={t("lic.inKey", { n: total })}
        />
      )}
    </div>
  );
}

function Owners({ card, code }: { card: KeyCard; code: string }) {
  const t = useT();
  const problem = useProblemText();
  const { limits } = useSystem();
  const ids = card.domains.map((d) => d.uid);
  const { data, error } = useQuery({
    queryKey: ownersKey(ids),
    // Владельцы меняются и без действий с ключами
    staleTime: 0,
    queryFn: () => Promise.all(ids.map(async (domainId) => (await listLicenses({ domainId })).items)),
  });
  const rows = (data ?? []).map((list) => list.find((l) => l.kind === code));
  const owners = rows.flatMap((row, i) => (row?.owners ?? []).map((uid) => ({ uid, i }))).slice(0, limits.idsMax);
  const names = useNames(owners.map((o) => o.uid));
  if (error) return <span className="sub">{problem(error)}</span>;
  if (!data) return <span className="sub">{t("common.loading")}</span>;
  if (!owners.length) return <span className="sub">{t("lic.noOwners")}</span>;
  const count = (row: License | undefined) => row?.ownersTotal ?? row?.owners?.length ?? 0;
  const more = rows.reduce((n, row) => n + count(row), 0) - owners.length;
  return (
    <>
      {owners.map(({ uid, i }) => (
        <span key={`${String(i)} ${uid}`} className="lic-ownc">
          {ids.length > 1 && <i className={`lic-sw lic-seg${String(i % 4)}`} title={card.domains[i]?.name} />}
          {names.get(uid) ?? uid}
        </span>
      ))}
      {more > 0 && <span className="sub">{t("opt.lic.more", { n: more })}</span>}
    </>
  );
}
