import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { useSystem } from "../../core/kinds/SystemProvider";
import { UnitBadge } from "../../form/UnitBadge";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { kindIcon } from "../../ui/kindIcon";
import { ListCard } from "../../ui/ListCard";
import { modelOf, type Item } from "../contents/items";
import { nodeTitle } from "../nodeStatus";
import { selection, useMark } from "../selection";

/** Состав выборки. */
export function Members({ items, units }: { items: readonly Item[]; units: readonly Unit[] }) {
  const t = useT();
  const mark = useMark();
  const { kinds } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const byId = new Map(units.map((u) => [u.uid, u]));
  return (
    <ListCard
      title={t("bulk.members")}
      items={items}
      noun={(n) => t("bulk.title", { n })}
      keyOf={(i) => i.node.id}
      text={(i) => [i.node.name, i.ip, modelOf(i), i.server, i.kindName]}
      placeholder={t("bulk.find")}
      empty={t("common.nothing")}
      row={(i) => {
        const code = kinds.get(i.kind)?.icon ?? i.kind;
        const icon = kindIcon(code);
        const unit = byId.get(i.node.id);
        const open = () => {
          // Отметки остаются: назад — «К выборке»
          selection.setState({ checking: false });
          go({ ...place, app: "hw", node: i.node.id, tab: "gen" }, { link: true });
        };
        return (
          <div className="it" onClick={open}>
            <span className={`ici ici-${code}`}>{icon && <Icon name={icon} />}</span>
            <span
              role="link"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") open();
              }}
            >
              {nodeTitle(i.node)}
              <small>{[i.server || t("bulk.noServer"), modelOf(i), i.ip].filter(Boolean).join(" · ")}</small>
            </span>
            {unit && <UnitBadge unit={unit} />}
            <Button
              small
              title={t("bulk.dropHint")}
              onClick={(e) => {
                e.stopPropagation();
                mark([i.node.id], false);
              }}
            >
              {t("bulk.drop")}
            </Button>
          </div>
        );
      }}
    />
  );
}
