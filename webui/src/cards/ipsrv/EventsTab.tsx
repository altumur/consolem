import { useT } from "../../core/i18n/I18n";
import { ChildList } from "../../form/ChildList";
import type { Parts } from "./parts";

/** «Источники событий»: их заводит драйвер. */
export function EventsTab({ parts }: { parts: Parts }) {
  const t = useT();
  return (
    <>
      <ChildList
        title={t("ips.tab.evs")}
        list={parts.eventSources}
        empty={t("ips.evs.none")}
        find={t("ips.evs.find")}
        noun="ips.evs.noun"
      />
      <p className="sub">{t("ips.evs.about")}</p>
    </>
  );
}
