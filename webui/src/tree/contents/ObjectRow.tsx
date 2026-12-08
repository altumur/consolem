import { useQuery } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import { getTreeChildren } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { kindIcon } from "../../ui/kindIcon";
import { modelOf, type Item, type State } from "./items";

interface Props {
  item: Item;
  /** Где ещё лежит устройство */
  note: string;
  current: boolean;
  marked: boolean;
  /** Выбрать; null — с клавиатуры */
  onPick: (e: MouseEvent | null) => void;
  onMark: () => void;
  onOpen: () => void;
}
export function ObjectRow({ item, note, current, marked, onPick, onMark, onOpen }: Props) {
  const t = useT();
  const { node, folder } = item;
  const { id, name } = node;
  const own = node.group === true;
  const icon = folder ? "folder" : kindIcon(node.icon ?? node.kind);
  const cls = ["gtbl-r", "fl-r", current && "on", marked && "ts-on"].filter(Boolean).join(" ");
  return (
    <tr
      className={cls}
      data-unit={id}
      tabIndex={0}
      aria-selected={current}
      onClick={onPick}
      onDoubleClick={onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter") onOpen();
        else if (e.key === " ") onPick(null);
        else return;
        e.preventDefault();
      }}
    >
      <td className="lan-chk">
        {!own && (
          <input
            type="checkbox"
            className="ts-chk"
            aria-label={t("tree.markOne", { name })}
            checked={marked}
            onClick={(e) => e.stopPropagation()}
            onChange={onMark}
          />
        )}
      </td>
      <td className="fl-nm">
        <span className="fl-nm-ic">
          <span className={`ici ici-${own ? "nofolder" : node.kind}`}>{icon ? <Icon name={icon} /> : "•"}</span>
        </span>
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
          {note && (
            <span className="fl-also" title={note}>
              {note}
            </span>
          )}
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
          <span className={item.state === "run" ? "bd" : "bd off"}>{t(`contents.state.${item.state as State}`)}</span>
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
