import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { Icon } from "../../ui/Icon";
import { kindIcon } from "../../ui/kindIcon";
import { ListCard } from "../../ui/ListCard";
import { modelOf, type Item } from "../contents/items";
import { selection, useMark } from "../selection";

/** Состав выборки. */
export function Members({ items }: { items: readonly Item[] }) {
  const t = useT();
  const mark = useMark();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  return (
    <ListCard
      title={t("bulk.members")}
      items={items}
      keyOf={(i) => i.node.id}
      text={(i) => [i.node.name, i.ip, modelOf(i), i.server, i.kindName]}
      placeholder={t("bulk.find")}
      empty={t("common.nothing")}
      row={(i) => {
        const icon = kindIcon(i.node.kind);
        return (
          <div className="it">
            <div>
              {icon && <Icon name={icon} />}{" "}
              <button
                type="button"
                className="lk"
                onClick={() => {
                  // Отметки остаются: назад — «К выборке»
                  selection.setState({ checking: false });
                  go({ ...place, app: "hw", node: i.node.id, tab: "gen" }, { link: true });
                }}
              >
                {i.node.name}
              </button>
              <div className="sub">{[i.kindName, i.ip, modelOf(i), i.server].filter(Boolean).join(" · ")}</div>
            </div>
            <button type="button" className="lk lk-act" onClick={() => mark([i.node.id], false)}>
              {t("bulk.drop")}
            </button>
          </div>
        );
      }}
    />
  );
}
