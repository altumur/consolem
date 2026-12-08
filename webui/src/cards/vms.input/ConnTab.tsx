import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { canDelete } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import type { FieldSchema } from "../../form/schema";
import { UnitCard } from "../../form/UnitCard";
import { DeleteDialog } from "../../tree/DeleteDialog";

export function ConnTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const system = useSystem();
  const [deleting, setDeleting] = useState(false);
  return (
    <UnitCard
      unit={unit}
      schema={schema}
      title={t("kbd.tab.gen")}
      fields={["name", "model", "port", "joystickSensitivity"]}
    >
      <p className="sub">
        {t("kbd.model")} {t("kbd.port")} {t("kbd.joy")}
      </p>
      {canDelete(system, unit.kind) && (
        <div className="kb-acts">
          <button type="button" className="lk lk-act kb-del" onClick={() => setDeleting(true)}>
            {t("kbd.delete")}
          </button>
        </div>
      )}
      {deleting && <DeleteDialog ids={[unit.uid]} onClose={() => setDeleting(false)} />}
    </UnitCard>
  );
}
