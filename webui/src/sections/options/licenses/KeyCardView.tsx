import { Fragment, useState, type ReactNode, type Ref } from "react";
import { useDomains } from "../../../core/domain/domain";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNav } from "../../../core/nav/nav";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { isOffline, useShownDomains } from "../useSettings";
import { DeleteConfirm, DetachConfirm } from "./Confirms";
import { Features } from "./Features";
import { limitsOf, patchOf, shareOf, type KeyCard } from "./model";
import { useKeyChanges, useServerCounts } from "./useLicenses";
import { productOf, type Words } from "./useWords";

const TONE = {
  active: "ok",
  expiring: "warn",
  expired: "err",
  mismatch: "err",
  missing: "err",
  unassigned: "mu",
  offline: "mu",
} as const;

interface Props {
  card: KeyCard;
  words: Words;
  /** Номер прихода к ключу по ссылке: сменился — шапка моргает; 0 — не приходили */
  flash: number;
  onEdit: () => void;
  ref: Ref<HTMLDivElement>;
}
export function KeyCardView({ card, words, flash, onEdit, ref }: Props) {
  const t = useT();
  const { can } = useSystem();
  const all = useDomains().data ?? [];
  const shown = useShownDomains();
  const { write, remove, failed } = useKeyChanges();
  const [detaching, setDetaching] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const servers = useServerCounts();
  const { key, domains, state } = card;
  const busy = state === "offline" || write.isPending || remove.isPending;
  const shared = domains.length > 1;
  const outside = domains.filter((d) => !shown.includes(d));
  const canEdit = can(key ? "patchLicenseKey" : "createLicenseKey");
  const detach = (ids: string[]) => {
    if (!key) return;
    const rest = domains.map((d) => d.uid).filter((id) => !ids.includes(id));
    const x = domains.find((d) => d.uid === ids[0])?.name ?? "";
    const done = t("lic.detached", { n: ids.length, x, key: key.serial });
    write.mutate({ key, patch: patchOf(key, all, rest, limitsOf(key)), done }, { onError: failed });
  };
  return (
    <div className={`card lic-card lic-${state}`} ref={ref} role="group" aria-label={words.name(card)}>
      <div key={flash} className={flash ? "ch lic-hd acc-flash" : "ch lic-hd"}>
        <span className="lic-dn">{words.name(card)}</span>
        {key?.edition === "free" && <span className="lic-st lic-st-mu lic-ed">{t("lic.free")}</span>}
        {shared && <span className="lic-st lic-st-mu">{t("lic.shared", { n: domains.length })}</span>}
        <span className={`lic-st lic-st-${TONE[state]}`}>{words.state(card)}</span>
        <span className="lic-acts">
          {canEdit && (
            <Button small primary={!key} disabled={!!key && busy} onClick={onEdit}>
              {t(!key ? "lic.add" : domains.length ? "lic.edit" : "lic.assign")}
            </Button>
          )}
        </span>
      </div>
      <div className="cb">
        {key && (
          <div className="lic-meta">
            <Fact label={t("lic.product")}>{productOf(key)}</Fact>
            {key.edition && key.edition !== "free" && <Fact label={t("lic.edition")}>{key.edition}</Fact>}
            <Fact label={t("lic.serial")}>{key.serial}</Fact>
            <Fact label={t("lic.expires")} warn={state === "expiring" || state === "expired"}>
              {words.expires(key)}
            </Fact>
            <Fact label={t("lic.serverCount")}>{domains.reduce((n, d) => n + (servers.get(d.uid) ?? 0), 0)}</Fact>
          </div>
        )}
        <Domains
          card={card}
          words={words}
          onDetach={
            key && can("patchLicenseKey")
              ? (id) => {
                  setDetaching([id]);
                }
              : undefined
          }
        />
        {!domains.length && (
          <div className="nt" role="note">
            {t("lic.idle")} {can("patchLicenseKey") && t("lic.idleHow")}
          </div>
        )}
        {!key && (
          <div className="nt err" role="status">
            {t("lic.noKeyNote")}
          </div>
        )}
        {shared && (
          <div className="nt" role="note">
            {outside.length ? t("lic.sharedWith", { x: outside.map((d) => d.name).join(", ") }) : t("lic.poolNote")}
          </div>
        )}
        {key?.stateText && (
          <div className="nt err" role="status">
            {key.stateText}
          </div>
        )}
        {card.features.length > 0 && <Features card={card} words={words} />}
        {key && (
          <div className="lic-foot">
            {shared && can("patchLicenseKey") && (
              <Button
                small
                disabled={busy}
                onClick={() => {
                  setDetaching(domains.map((d) => d.uid));
                }}
              >
                {t("lic.detachAll")}
              </Button>
            )}
            {can("deleteLicenseKey") && (
              <Button
                small
                danger
                disabled={busy}
                title={state === "offline" ? t("lic.domainsLost") : undefined}
                onClick={() => {
                  setDeleting(true);
                }}
              >
                {t("lic.delete")}
              </Button>
            )}
          </div>
        )}
      </div>
      {key && detaching.length > 0 && (
        <DetachConfirm
          card={card}
          ids={detaching}
          words={words}
          {...(detaching.length > 1 && { title: t("lic.detachAllTitle") })}
          action={t(detaching.length > 1 ? "lic.detachAllDo" : "lic.detach")}
          onConfirm={() => {
            detach(detaching);
          }}
          onClose={() => {
            setDetaching([]);
          }}
        />
      )}
      {key && deleting && (
        <DeleteConfirm
          card={card}
          licenseKey={key}
          words={words}
          onConfirm={() => {
            remove.mutate(key);
          }}
          onClose={() => {
            setDeleting(false);
          }}
        />
      )}
    </div>
  );
}

function Fact({ label, warn = false, children }: { label: string; warn?: boolean; children: ReactNode }) {
  return (
    <div>
      <span>{label}</span>
      <b className={warn ? "lic-warn" : undefined}>{children}</b>
    </div>
  );
}

/** Домены ключа: доля пула и лимиты. Домен вне выбора бледнее. */
function Domains({
  card,
  words,
  onDetach,
}: {
  card: KeyCard;
  words: Words;
  onDetach: ((id: string) => void) | undefined;
}) {
  const t = useT();
  const go = useNav((s) => s.go);
  const shown = useShownDomains();
  const servers = useServerCounts();
  const { domains, features } = card;
  const cameras = features.find((f) => f.code === "cameras");
  if (!domains.length) return null;
  const part = domains.some((d) => !shown.includes(d));
  return (
    <div className="lic-doms">
      {domains.map((domain, i) => {
        const limits = features.map((f) => [f, shareOf(f, domain.uid)] as const).filter(([, s]) => s.limit !== null);
        const facts: ReactNode[] = [
          t("lic.serversN", { n: servers.get(domain.uid) ?? 0 }),
          cameras && domains.length > 1 && t("lic.cameras", { n: shareOf(cameras, domain.uid).used }),
          isOffline(domain) && t("tpl.offline"),
          limits.length > 0 && (
            <>
              {t("lic.limit")}:{" "}
              {limits.map(([f, { used, limit }], n) => (
                <Fragment key={f.code}>
                  {n > 0 && ", "}
                  <span className={used >= Number(limit) ? "lic-warn" : undefined}>
                    {words.feature(f)} {t("lic.of", { used, total: String(limit) })}
                  </span>
                </Fragment>
              ))}
            </>
          ),
        ].filter(Boolean);
        return (
          <span key={domain.uid} className={shown.includes(domain) ? "lic-dom" : "lic-dom lic-dim"}>
            {domains.length > 1 && (
              <i className={`lic-sw lic-seg${String(i % 4)}${part && shown.includes(domain) ? " lic-hl" : ""}`} />
            )}
            <button
              type="button"
              className="lk"
              onClick={() => {
                go({ app: "hw", node: domain.uid, tab: "lic" }, { link: true, domain: domain.uid });
              }}
            >
              {domain.name}
            </button>
            <span className="sub">
              {facts.map((fact, n) => (
                <span key={n}>
                  {n > 0 && " · "}
                  {fact}
                </span>
              ))}
            </span>
            {onDetach && (
              <button
                type="button"
                className="lic-rm"
                title={t("lic.detach")}
                aria-label={`${t("lic.detach")}: ${domain.name}`}
                onClick={() => {
                  onDetach(domain.uid);
                }}
              >
                <Icon name="x" size={12} />
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
}
