import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import type { ProfileCard } from "../../core/kinds/card";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useChannelSwitch } from "../../form/cascade";
import { EnabledLine } from "../../form/EnabledLine";
import { MoveField } from "../../form/MoveField";
import { UnitCard } from "../../form/UnitCard";
import { useUnitSchema } from "../../form/useUnitSchema";
import { RelayTest } from "./RelayTest";

/** Микрофон, вход или выход устройства. */
function PeriphCard({ unit }: { unit: Unit }) {
  const t = useT();
  const text = useText();
  const { kinds, can } = useSystem();
  const schema = useUnitSchema(unit);
  const switchChannel = useChannelSwitch(unit);
  if (!schema) return null;
  const kind = kinds.get(unit.kind);
  const hasTest = can("runUnitAction") && kind?.actions?.some((a) => a.id === "output");
  return (
    <UnitCard
      unit={unit}
      schema={schema}
      title={t("periph.title")}
      mark={text(kind?.label)}
      head={<EnabledLine unit={unit} onSwitch={switchChannel} />}
      fields={["name", "channel", "inputType", "norm", "alarmResetSec"]}
      labels={{ channel: t("periph.number") }}
    >
      {schema.properties?.["alarmResetSec"] && <p className="sub">{t("periph.reset")}</p>}
      <MoveField unit={unit} />
      {unit.kind === "mic" && <p className="sub">{t("periph.micMove")}</p>}
      {hasTest && <RelayTest unit={unit} />}
    </UnitCard>
  );
}

export const periphCards: ProfileCard[] = ["mic", "sensor", "relay"].map((kind) => ({
  for: `kind:${kind}`,
  tabs: () => [{ id: "gen", label: "card.main" }],
  Card: PeriphCard,
}));
