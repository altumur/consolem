import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { editWizard, openDetectorWizard } from "../../form/detectors/wizard/draft";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { modelOf, type Item } from "../contents/items";
import { groupBy } from "./plan";
import { OnlyModel } from "./Tabs";

/** Детекторы камер выборки: какие есть и добавить всем. */
export function DetectorsTab({ units, items }: { units: readonly Unit[]; items: readonly Item[] }) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const models = groupBy(items, modelOf);
  const all = useQuery(unitsQuery({ implements: "vms.detector/1" })).data ?? [];
  const cameras = new Set(units.map((u) => u.uid));
  const own = groupBy(
    all.filter((d) => d.parentId !== null && cameras.has(d.parentId)),
    (d) => {
      const { detectorKind } = d.properties;
      return typeof detectorKind === "string" ? detectorKind : text(kinds.get(d.kind)?.label) || d.kind;
    },
  );
  const list = [...own].map(([name, { length }]) => `${name} ×${length}`).join(" · ");
  const have = <p className="sub">{list ? t("bulk.det.have", { list }) : t("bulk.det.none")}</p>;
  if (models.size > 1)
    return (
      <Card title={t("bulk.tab.det")}>
        <div className="nt">{t("bulk.det.oneModel", { n: models.size })}</div>
        <OnlyModel models={models} />
        {have}
      </Card>
    );
  const add = () => {
    openDetectorWizard(null);
    editWizard(() => ({ cameras: [...cameras] }));
  };
  return (
    <Card title={t("bulk.tab.det")}>
      <Button small onClick={add}>
        {t("tree.menu.addDetectors")}
      </Button>
      {have}
      <p className="sub">{t("bulk.det.zones")}</p>
    </Card>
  );
}
