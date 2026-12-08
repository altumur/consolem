import { useDomainChoice } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";

/** Выбранный домен словом: имя или «Все домены». */
export function useDomainName() {
  const t = useT();
  const domain = useDomainChoice();
  const { world } = useAccess();
  return (domain && world.folders.get(domain)?.name) || t("rail.allDomains");
}
