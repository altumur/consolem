import { useId } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { shown } from "../core/draft/draft";
import { useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";

/** Имя в «Все параметры»: его пишут экраны по-разному, поэтому здесь его только показывают, как в старой. */
export function BaseName({ unit }: { unit: Unit }) {
  const t = useT();
  const id = useId();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const name = shown(unit, draft, ["name"]);
  return (
    <div>
      <label htmlFor={id}>{t("card.name")}</label>
      <input id={id} type="text" readOnly disabled value={typeof name === "string" ? name : unit.name} />
      <small className="sub">{t("card.nameNote")}</small>
    </div>
  );
}
