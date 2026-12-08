import { useId, useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { setChange } from "./draft";
import { nameBy, TEMPLATES, type Template, type World } from "./plan";

/** «Переименовать по шаблону…»: имена уходят в план. */
export function RenameDialog({ units, world, onClose }: { units: readonly Unit[]; world: World; onClose: () => void }) {
  const t = useT();
  const id = useId();
  const [template, setTemplate] = useState<Template>("default");
  return (
    <Dialog
      title={t("bulk.rename")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            primary
            onClick={() => {
              setChange({ template });
              onClose();
            }}
          >
            {t("bulk.toPlan")}
          </Button>
        </>
      }
    >
      <label htmlFor={id}>{t("bulk.template")}</label>
      <select id={id} value={template} onChange={(e) => setTemplate(e.target.value as Template)}>
        {TEMPLATES.map((x) => (
          <option key={x} value={x}>
            {t(`bulk.template.${x}`)}
          </option>
        ))}
      </select>
      <p className="sub">{t("bulk.preview")}</p>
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
