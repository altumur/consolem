import { useT } from "../../core/i18n/I18n";
import { UnitBadge } from "../../form/UnitBadge";
import { Button } from "../../ui/Button";
import { ListCard } from "../../ui/ListCard";
import { modelOf } from "../contents/items";
import { nodeTitle } from "../nodeStatus";
import { selection, useMark } from "../selection";
import { UnitRow } from "../UnitRow";
import type { Selected } from "./useSelected";

/** Состав выборки. */
export function Members({ units, items }: Pick<Selected, "units" | "items">) {
  const t = useT();
  const mark = useMark();
  const rows = units.flatMap((unit, i) => {
    const item = items[i];
    return item ? [{ unit, item }] : [];
  });
  return (
    <ListCard
      name="bulk:list"
      title={t("bulk.members")}
      items={rows}
      keyOf={({ unit }) => unit.uid}
      text={({ item }) => [item.node.name, item.ip, modelOf(item), item.server]}
      placeholder={t("bulk.find")}
      empty={t("bulk.empty")}
      noun={(n) => t("bulk.noun", { n })}
      row={({ unit, item }) => (
        <UnitRow
          unit={unit}
          title={nodeTitle(item.node)}
          sub={[item.server, modelOf(item), item.ip].filter(Boolean).join(" · ")}
          // Отметки остаются: назад — «К выборке»
          onOpen={() => selection.setState({ checking: false })}
        >
          <UnitBadge unit={unit} />
          <Button
            small
            title={t("bulk.dropHint")}
            onClick={(e) => {
              e.stopPropagation();
              mark([unit.uid], false);
            }}
          >
            {t("bulk.drop")}
          </Button>
        </UnitRow>
      )}
    />
  );
}
