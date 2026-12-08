import type { Unit } from "../../core/api/gen/contract.schemas";
import { samePath } from "../../core/draft/draft";
import { editUnit } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import type { ProfileCard } from "../../core/kinds/card";
import { ChildList } from "../../form/ChildList";
import { canSwitch, ENABLED } from "../../form/enabled";
import { EnabledLine } from "../../form/EnabledLine";
import { useChildren } from "../../form/useChildren";
import { UnitCard } from "../../form/UnitCard";
import { useUnitSchema } from "../../form/useUnitSchema";
import { useSystem } from "../../core/kinds/SystemProvider";

/** Канал ввода-вывода IP-сервера. */
function ChannelCard({ unit, tab }: { unit: Unit; tab: string }) {
  const t = useT();
  const system = useSystem();
  const schema = useUnitSchema(unit);
  const kids = useChildren(unit.uid);
  if (tab === "kids") return <ChildList title={t("channel.kids")} list={kids} empty={t("channel.noKids")} />;
  if (!schema) return null;
  const head = (
    <>
      <EnabledLine
        unit={unit}
        disabled={!kids}
        onSwitch={(on) => kids?.filter((u) => canSwitch(system, u)).forEach((u) => editUnit(u, ENABLED, on))}
      />
      <p className="sub">{t(kids ? "channel.cascade" : "channel.reading")}</p>
    </>
  );
  return (
    <>
      <UnitCard
        unit={unit}
        schema={schema}
        title={t("channel.title")}
        head={head}
        fields={["name", "channel"]}
        labels={{ channel: t("channel.number") }}
      />
      <ChildList title={t("kids.title")} list={kids} empty={t("kids.none")} />
    </>
  );
}

export const channelCard: ProfileCard = {
  for: "kind:channel",
  tabs: () => [
    { id: "gen", label: "card.main" },
    { id: "kids", label: "kids.tab" },
  ],
  Card: ChannelCard,
  planInner: ({ kind }, path) =>
    samePath(path, ENABLED) && ["sensor", "relay"].includes(kind) ? "channel.follows" : null,
};
