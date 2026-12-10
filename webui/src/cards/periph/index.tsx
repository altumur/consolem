import type { Unit } from "../../core/api/gen/contract.schemas";
import { samePath } from "../../core/draft/draft";
import { ENABLED } from "../../form/enabled";
import { useT } from "../../core/i18n/I18n";
import type { ProfileCard } from "../../core/kinds/card";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useChannelSwitch } from "../../form/cascade";
import { EnabledLine } from "../../form/EnabledLine";
import { MoveField } from "../../form/MoveField";
import { RulesCard } from "../../form/rules/RulesCard";
import { UnitCard, UnitFields } from "../../form/UnitCard";
import { useUnitSchema } from "../../form/useUnitSchema";
import { RelayTest } from "./RelayTest";

/** Микрофон, вход или выход устройства. */
function PeriphCard({ unit }: { unit: Unit }) {
  const t = useT();
  const { kinds, can } = useSystem();
  const schema = useUnitSchema(unit);
  const switchChannel = useChannelSwitch(unit);
  if (!schema) return null;
  const hasTest = can("runUnitAction") && kinds.get(unit.kind)?.actions?.some((a) => a.id === "output");
  const mic = unit.kind === "mic";
  return (
    <>
      <UnitCard
        unit={unit}
        schema={schema}
        title={t("periph.title")}
        head={<EnabledLine unit={unit} onSwitch={switchChannel} />}
        fields={["name", "kind", "channel"]}
        labels={{ channel: t("periph.number") }}
        more={
          mic && (
            <div className="cm-sel">
              <UnitFields unit={unit} schema={schema} fields={["inputType"]} grid="" />
            </div>
          )
        }
      >
        {!mic && (
          <UnitFields
            unit={unit}
            schema={schema}
            fields={["norm", "alarmResetSec"]}
            hints={{ alarmResetSec: <p className="sub">{t("periph.reset")}</p> }}
            filled={["alarmResetSec"]}
          />
        )}
        <MoveField unit={unit} note={mic && <p className="sub">{t("periph.micMove")}</p>} />
        {hasTest && <RelayTest unit={unit} />}
      </UnitCard>
      {!mic && <RulesCard unit={unit} />}
    </>
  );
}

export const periphCards: ProfileCard[] = ["mic", "sensor", "relay"].map((kind) => ({
  for: `kind:${kind}`,
  tabs: () => [{ id: "gen", label: "card.main" }],
  Card: PeriphCard,
  planInner: ({ kind: inner }, path) =>
    inner === "channel" && samePath(path, ENABLED) && kind !== "mic" ? "periph.followsIo" : null,
}));
