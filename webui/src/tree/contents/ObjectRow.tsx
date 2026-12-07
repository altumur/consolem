import { useQuery } from "@tanstack/react-query";
import { getTreeChildren } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { kindIcon } from "../../ui/kindIcon";
import { mark } from "../selection";
import { modelOf, type Item, type State } from "./items";

interface Props {
  item: Item;
  current: boolean;
  marked: boolean;
  onPick: () => void;
  onOpen: () => void;
}
export function ObjectRow({ item, current, marked, onPick, onOpen }: Props) {
  const t = useT();
  const { node, folder } = item;
  const { id, name } = node;
  const own = node.group === true;
  const icon = folder ? "folder" : kindIcon(node.icon ?? node.kind);
  const cls = ["gtbl-r", "fl-r", current && "on", marked && "ts-on"].filter(Boolean).join(" ");
  return (
    <tr
      className={cls}
      tabIndex={0}
      aria-selected={current}
      onClick={onPick}
      onDoubleClick={onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter") onOpen();
        else if (e.key === " ") onPick();
        else return;
        e.preventDefault();
      }}
    >
      <td className="lan-chk">
        {!own && (
          <input
            type="checkbox"
            className="ts-chk"
            aria-label={t("tree.check", { name })}
            checked={marked}
            onClick={(e) => e.stopPropagation()}
            onChange={() => mark([id], !marked)}
          />
        )}
      </td>
      <td className="fl-nm">
        <span className="fl-nm-ic">{icon && <Icon name={icon} />}</span>
        <span className="fl-nm-tx">
          <button
            type="button"
            className="lk fl-name-t"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
          >
            {name}
          </button>
          <span className="lan-sub">
            {folder ? !own && <Count id={id} /> : [modelOf(item), item.server].filter(Boolean).join(" · ")}
          </span>
        </span>
      </td>
      <Cell value={own ? t("contents.outside") : item.kindName} />
      <Cell value={item.ip} />
      <Cell value={item.server} />
      <Cell value={modelOf(item)} />
      <td>
        {folder ? (
          <span className="fl-none">—</span>
        ) : (
          <span className={item.state === "run" ? "bd" : "bd off"}>{t(`tree.status.${item.state as State}`)}</span>
        )}
      </td>
    </tr>
  );
}

const Cell = ({ value }: { value: string }) => <td>{value || <span className="fl-none">—</span>}</td>;

/** Сколько объектов в папке. */
function Count({ id }: { id: string }) {
  const t = useT();
  const { data } = useQuery({
    queryKey: ["units", "count", id],
    staleTime: 30_000,
    queryFn: async () => (await getTreeChildren({ layout: "folders", parentId: id, limit: 1 })).parentCount ?? null,
  });
  return data === undefined ? "…" : data === null ? null : t("contents.objects", { n: data });
}
