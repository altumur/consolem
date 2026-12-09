import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { canDelete } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitQuery } from "../../core/units/queries";
import { EnabledLine } from "../../form/EnabledLine";
import { asFields, type FieldSchema } from "../../form/schema";
import { RangeNote } from "../../form/RangeNote";
import { UnitCard } from "../../form/UnitCard";
import { DeleteDialog } from "../../tree/DeleteDialog";

const JOY = "joystickSensitivity";

export function ConnTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const system = useSystem();
  const [deleting, setDeleting] = useState(false);
  const common = useDomainJoystick(unit.domainId ?? "");
  const joy = schema.properties?.[JOY];
  const port = schema.properties?.["port"];
  const own: FieldSchema = {
    ...schema,
    // Модель не меняют: звёздочка обязательного поля лишняя
    required: [],
    properties: {
      ...schema.properties,
      // Стёртый порт — не пустая строка, а «не задан»
      ...(port && { port: { ...port, type: ["string", "null"] } }),
      ...(joy && {
        [JOY]: { ...joy, "x-ui-unit": "", examples: common === null ? [] : [t("kbd.joyDomain", { common })] },
      }),
    },
  };
  return (
    <UnitCard
      unit={unit}
      schema={own}
      title={t("kbd.tab.gen")}
      head={<EnabledLine unit={unit} bare />}
      fields={["model", "port", JOY]}
      labels={{ [JOY]: t("kbd.joy") }}
      hints={{
        model: <p className="sub">{t("kbd.model")}</p>,
        port: <p className="sub">{t("kbd.port")}</p>,
        [JOY]: <RangeNote unit={unit} schema={schema} name={JOY} />,
      }}
      grid="g g-form"
    >
      {canDelete(system, unit.kind) && (
        <div className="kb-acts">
          <button type="button" className="lk lk-act kb-del" onClick={() => setDeleting(true)}>
            {t("kbd.delete")}
          </button>
        </div>
      )}
      {deleting && (
        <DeleteDialog
          ids={[unit.uid]}
          words={{
            title: t("kbd.del.title", { name: unit.name }),
            count: t("kbd.del.count"),
            body: <Loss />,
          }}
          onClose={() => setDeleting(false)}
        />
      )}
    </UnitCard>
  );
}

function Loss() {
  const t = useT();
  return (
    <>
      <div className="lw-cf lw-cf-lost">
        <b>{t("lic.willLose")}</b>
        <ul>
          <li>{t("kbd.del.pad")}</li>
          <li>{t("kbd.del.keys")}</li>
        </ul>
      </div>
      <div className="lw-cf">
        <b>{t("lic.willKeep")}</b>
        <ul>
          <li>{t("kbd.del.others")}</li>
        </ul>
      </div>
    </>
  );
}

/** Чувствительность джойстика из опций домена: её берёт пульт без своего значения. */
function useDomainJoystick(domainId: string): number | null {
  const { kinds } = useSystem();
  const domain = useQuery({ ...unitQuery(domainId), enabled: domainId !== "" }).data;
  if (!domain) return null;
  const group = asFields(kinds.get(domain.kind)?.schema).properties?.["ptz"];
  const value =
    (domain.properties["ptz"] as Record<string, unknown> | undefined)?.[JOY] ?? group?.properties?.[JOY]?.default;
  return typeof value === "number" ? value : null;
}
