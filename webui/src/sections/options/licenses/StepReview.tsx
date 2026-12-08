import type { LicenseKey } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { checkLimits, keyOfDomain, usedIn } from "./model";
import type { StepProps } from "./StepDomains";
import { useLossText } from "./StepLimits";

interface Props extends StepProps {
  licenseKey: LicenseKey;
  removed: readonly string[];
  onStep: (step: number) => void;
}
export function StepReview({ licenseKey, removed, onStep, keys, domains, words, chosen, limits, features }: Props) {
  const t = useT();
  const lossText = useLossText();
  const own = domains.filter((d) => chosen.includes(d.uid));
  const nameOf = (id: string) => domains.find((d) => d.uid === id)?.name ?? id;
  const limitsText = (id: string) =>
    features
      .map((f) => [f, limits[f.code]?.[id] ?? null] as const)
      .filter(([, limit]) => limit !== null)
      .map(([f, limit]) => `${words.feature(f)} ${t("lic.wz.atMost")} ${String(limit)}`)
      .join("; ") || t("lic.wz.unlimitedShort");
  const losses = [
    ...own.flatMap(({ uid, name }) => {
      const now = keyOfDomain(keys, uid);
      return now && now.id !== licenseKey.id ? [t("lic.wz.movesFrom", { x: name, key: now.serial })] : [];
    }),
    ...removed.map((id) => `${nameOf(id)} ${t("lic.wz.leaves")}`),
  ];
  const notes =
    own.length < 2
      ? []
      : features.flatMap((f) =>
          checkLimits(
            f.total,
            own.map(({ uid }) => ({
              id: uid,
              used: usedIn(keys, uid, f.code),
              limit: limits[f.code]?.[uid] ?? null,
            })),
          )
            .notes.filter((n) => n.code === "short" || n.code === "sum")
            .map((n) => ({
              lost: n.code === "short",
              text:
                n.code === "short"
                  ? `${nameOf(n.domain)}: ${words.feature(f)} — ${lossText(f.code, n.used - n.limit)}`
                  : `${words.feature(f)}: ${t("lic.wz.overPool", { n: n.by })}`,
            })),
        );
  const changes = [...losses, ...notes.map((n) => n.text)];
  const edit = (step: number) => (
    <button
      type="button"
      className="lk lk-act lw-chg"
      onClick={() => {
        onStep(step);
      }}
    >
      {t("lic.wz.change")}
    </button>
  );
  return (
    <>
      <dl className="wz-kv lw-rev">
        <dt>{t("lic.wz.step.key")}</dt>
        <dd>{t("opt.lic.key", { x: licenseKey.serial })}</dd>
        <dt>{t("lic.wz.step.domains")}</dt>
        <dd>
          {own.map((d) => d.name).join(", ")} {edit(1)}
        </dd>
        <dt>{t("lic.wz.step.limits")}</dt>
        <dd>
          {own.length < 2
            ? t("lic.wz.noLimits")
            : own.map(({ uid, name }) => (
                <div key={uid}>
                  <b>{name}</b>: {limitsText(uid)}
                </div>
              ))}
          {own.length > 1 && edit(2)}
        </dd>
      </dl>
      {changes.length > 0 && (
        <div className={losses.length || notes.some((n) => n.lost) ? "lw-cf lw-cf-lost" : "lw-cf"}>
          <b>{t("lic.wz.changes")}</b>
          <ul>
            {changes.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="sub">{t("lic.wz.reviewHint")}</p>
    </>
  );
}
