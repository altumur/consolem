import type { ReactNode } from "react";
import type { EditSection } from "../../form/EditSections";

/** Раздел с блоком под его полями. */
export function withAfter(section: EditSection, after: ReactNode): EditSection {
  const { body } = section;
  return {
    ...section,
    body: (editing) => (
      <>
        {typeof body === "function" ? body(editing) : body}
        {after}
      </>
    ),
  };
}
