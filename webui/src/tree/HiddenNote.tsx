import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { setPicked, setQuery, setStatus } from "./filter";
import { useHiddenInTree } from "./foundCount";

const PLACES = ["core.domain/1", "core.folder/1", "vms.server/1", "vms.archive/1"];

/** Отбор дерева открытого объекта не показывает. */
export function HiddenNote({ unit }: { unit: Unit }) {
  const t = useT();
  const system = useSystem();
  const hidden = useHiddenInTree(unit.uid);
  if (!hidden || PLACES.some((p) => isOf(system, unit.kind, p))) return null;
  return (
    <div className="nt" role="status">
      {t("tree.hidden")}{" "}
      <button
        type="button"
        className="lk lk-act"
        onClick={() => {
          setQuery("");
          setStatus(null);
          setPicked(null);
        }}
      >
        {t("tree.hidden.reset")}
      </button>
    </div>
  );
}
