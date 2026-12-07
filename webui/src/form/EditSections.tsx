import { useState, type ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { shown, type Path } from "../core/draft/draft";
import { drafts, editUnit } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { Button } from "../ui/Button";
import { Sections, type Section } from "../ui/Sections";

export interface EditSection extends Omit<Section, "body"> {
  /** Места правок. Есть — раздел открывает поля по «Изменить», «Отменить» возвращает эти места */
  edits?: readonly Path[];
  body: ReactNode | ((editing: boolean) => ReactNode);
}

/** Разделы карточки: значения текстом, поля — по «Изменить». Правка идёт в общий черновик. */
export function EditSections({ unit, page, items }: { unit: Unit; page: string; items: EditSection[] }) {
  const t = useT();
  const { can } = useSystem();
  // Раздел в правке → значения, с которых её начали
  const [open, setOpen] = useState<ReadonlyMap<string, readonly unknown[]>>(new Map());
  const close = (id: string) => setOpen((was) => new Map([...was].filter(([key]) => key !== id)));
  const start = ({ id, edits = [] }: EditSection) => {
    const draft = drafts.getState().drafts[unit.uid];
    setOpen((was) =>
      new Map(was).set(
        id,
        edits.map((path) => shown(unit, draft, path)),
      ),
    );
  };
  const cancel = ({ id, edits = [] }: EditSection) => {
    const was = open.get(id) ?? [];
    edits.forEach((path, i) => editUnit(unit, path, was[i]));
    close(id);
  };
  return (
    <Sections
      page={page}
      items={items.map((s): Section => {
        const editing = open.has(s.id);
        const editable = !!s.edits?.length && can("patchUnit");
        return {
          ...s,
          body: typeof s.body === "function" ? s.body(editing && editable) : s.body,
          actions: editable ? (
            <>
              {s.actions}
              {editing ? (
                <>
                  <Button small onClick={() => cancel(s)}>
                    {t("common.undo")}
                  </Button>
                  <Button small primary onClick={() => close(s.id)}>
                    {t("sections.toPlan")}
                  </Button>
                </>
              ) : (
                <Button small onClick={() => start(s)}>
                  {t("sections.edit")}
                </Button>
              )}
            </>
          ) : (
            s.actions
          ),
        };
      })}
    />
  );
}
