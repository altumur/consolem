import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";

/** Плашка связи с доменом или сервером. */
export function LinkBadge({ unit, of }: { unit: Unit; of: "domain" | "server" }) {
  const t = useT();
  const link = unit.status?.link;
  if (link === "offline") return <span className="bd off">{t(`tree.lost.${of}`)}</span>;
  return link === "online" ? <span className="bd">{t("badge.link")}</span> : null;
}
