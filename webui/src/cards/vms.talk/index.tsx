import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { isOf } from "../../core/kinds/abilities";
import type { ProfileCard } from "../../core/kinds/card";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitQuery } from "../../core/units/queries";
import { MoveField } from "../../form/MoveField";
import { UnitCard } from "../../form/UnitCard";
import { useUnitSchema } from "../../form/useUnitSchema";
import { AudioFiles } from "./AudioFiles";
import { asFiles, fileName } from "./files";
import { SpeakerTest } from "./SpeakerTest";

/** Динамик устройства или сервера. */
function SpeakerCard({ unit }: { unit: Unit }) {
  const t = useT();
  const system = useSystem();
  const schema = useUnitSchema(unit);
  const parent = useQuery({ ...unitQuery(unit.parentId ?? ""), enabled: unit.parentId !== null }).data;
  if (!schema) return null;
  const onServer = parent !== undefined && isOf(system, parent.kind, "vms.server/1");
  // Кодек — у динамика устройства
  const fields = ["name", "channel", "playbackMode", "volume", ...(onServer ? [] : ["audioCodec"])];
  return (
    <>
      <UnitCard
        unit={unit}
        schema={schema}
        title={t("spk.title")}
        fields={fields}
        labels={{ channel: t("periph.number") }}
      >
        <MoveField unit={unit} />
        <SpeakerTest unit={unit} />
      </UnitCard>
      <AudioFiles unit={unit} schema={schema} />
    </>
  );
}

const PlanFiles = ({ value }: { value: unknown }) => asFiles(value).map(fileName).join(", ") || "—";

export const speakerCard: ProfileCard = {
  for: "vms.talk/1",
  tabs: () => [{ id: "gen", label: "card.main" }],
  Card: SpeakerCard,
  planValues: { audioFiles: PlanFiles },
};
