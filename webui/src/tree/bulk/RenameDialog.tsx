import { useId, useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { useScopeText } from "./Scope";
import { nameBy, TEMPLATES, type Template, type World } from "./plan";

interface Props {
  units: readonly Unit[];
  /** Сколько отмечено */
  total: number;
  world: World;
  onPlan: (template: Template) => void;
  onClose: () => void;
}
/** «Переименовать по шаблону…»: имена уходят в план. */
export function RenameDialog({ units, total, world, onPlan, onClose }: Props) {
  const t = useT();
  const id = useId();
  const what = useScopeText();
  const [template, setTemplate] = useState<Template>("default");
  return (
    <Dialog
      title={t("bulk.rename")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.undo")}</Button>
          <Button primary onClick={() => onPlan(template)}>
            {t("bulk.toPlan")}
          </Button>
        </>
      }
    >
      <div className="g" style={{ gridTemplateColumns: "1fr" }}>
        <div>
          <label htmlFor={id}>{t("bulk.template")}</label>
          <select id={id} value={template} onChange={(e) => setTemplate(e.target.value as Template)}>
            {TEMPLATES.map((x) => (
              <option key={x} value={x}>
                {t(`bulk.template.${x}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {what && (
        <div className="nt" style={{ marginBlockStart: 10 }}>
          {t("bulk.rename.part", { n: units.length, what, rest: total - units.length })}
        </div>
      )}
      <p className="sub" style={{ marginBlockStart: 10 }}>
        {t("bulk.preview")}
      </p>
      <ul className="bk-prev">
        {units.slice(0, 3).map((u) => (
          <li key={u.uid}>
            {u.name} → <b>{nameBy(template, u, world.kindName(u))}</b>
          </li>
        ))}
      </ul>
      <p className="sub">{t("bulk.renameNote")}</p>
    </Dialog>
  );
}
