import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { isOf } from "../../core/kinds/abilities";
import type { PlanValueProps, ProfileCard } from "../../core/kinds/card";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitQuery } from "../../core/units/queries";
import { MoveField } from "../../form/MoveField";
import { UnitCard } from "../../form/UnitCard";
import { useUnitSchema } from "../../form/useUnitSchema";
import { AudioFiles } from "./AudioFiles";
import { asFiles, fileName, type AudioFile } from "./files";
import { SpeakerTest } from "./SpeakerTest";

// Профиль: нет поля — громкость 100
const ABSENT = { volume: 100 };

/** Динамик устройства или сервера. */
function SpeakerCard({ unit }: { unit: Unit }) {
  const t = useT();
  const system = useSystem();
  const schema = useUnitSchema(unit);
  const { data: parent, isLoading } = useQuery({ ...unitQuery(unit.parentId ?? ""), enabled: unit.parentId !== null });
  // Без владельца неизвестно, есть ли поле кодека: оно сдвинуло бы список файлов под мышью
  if (!schema || isLoading) return null;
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
        filled={["volume"]}
        absent={ABSENT}
      >
        <MoveField unit={unit} />
        <SpeakerTest unit={unit} />
      </UnitCard>
      <AudioFiles unit={unit} schema={schema} />
    </>
  );
}

/** Файлы в плане: было — сколько, станет — что изменилось. */
function PlanFiles({ value, was }: PlanValueProps) {
  const t = useT();
  const now = asFiles(value);
  if (!was) return t("spk.plan.files", { n: now.length });
  const before = asFiles(was.value);
  const paths = (list: AudioFile[], other: AudioFile[]) =>
    list.map((f) => f.path).filter((p) => other.some((f) => f.path === p));
  const lines = [
    ...now.filter((f) => !paths(now, before).includes(f.path)).map((f) => t("spk.plan.added", { name: fileName(f) })),
    ...before
      .filter((f) => !paths(before, now).includes(f.path))
      .map((f) => t("spk.plan.removed", { name: fileName(f) })),
  ];
  const moved = paths(before, now).join("\n") !== paths(now, before).join("\n");
  return [...lines, ...(moved || !lines.length ? [t("spk.plan.order")] : [])].join("; ");
}

export const speakerCard: ProfileCard = {
  for: "vms.talk/1",
  tabs: () => [{ id: "gen", label: "card.main" }],
  Card: SpeakerCard,
  planValues: { audioFiles: PlanFiles },
  planAbsent: ABSENT,
};
