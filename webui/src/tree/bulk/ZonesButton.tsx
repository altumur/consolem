import { compareText } from "../../core/i18n/compare";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { useNames } from "../../form/RefField";
import { Button } from "../../ui/Button";

/** Отмечены одни детекторы: открыть первый, сначала — кому нужна линия. */
export function ZonesButton({ units }: { units: readonly Unit[] }) {
  const t = useT();
  const system = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const all = units.length > 0 && units.every((u) => isOf(system, u.kind, "vms.detector/1"));
  const cameras = useNames(
    all ? [...new Set(units.flatMap((u) => u.parentId ?? []))].slice(0, system.limits.idsMax) : [],
  );
  if (!all) return null;
  const lineless = (u: Unit) => Number(u.properties["detectorKind"] === "linecross" && !u.properties["zone"]);
  const camera = (u: Unit) => cameras.get(u.parentId ?? "") ?? "";
  const [first] = units.toSorted((a, b) => lineless(b) - lineless(a) || compareText(camera(a), camera(b), true));
  return (
    <Button small onClick={() => first && go({ ...place, app: "hw", node: first.uid, tab: "gen" }, { link: true })}>
      {t("bulk.drawZones")}
    </Button>
  );
}
