import { useKept } from "../../core/kept";
import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import { Filters } from "./Controls";
import { keyEndsSoon } from "./issues";
import { KeysState, KeyTable, useKeys } from "./KeyTable";
import { Card, ListPage } from "./Page";

/** Все ключи системы: при утечке и для проверки. Новый ключ выпускают в карточке пользователя. */
export function KeysPage() {
  const t = useT();
  const { manager, today } = useAccess();
  const { query, keys = [] } = useKeys();
  const [filter, setFilter] = useKept<keyof typeof sets>("acc:keys.filter", "all");
  const sets = {
    all: keys,
    soon: keys.filter((k) => keyEndsSoon(k, today)),
    off: keys.filter((k) => k.state !== "active"),
    never: keys.filter((k) => !k.lastUsedAt),
  };
  // Отбор опустел — снова видны все
  const at = sets[filter].length ? filter : "all";
  const item = (id: keyof typeof sets) => [id, t(`access.keyFilter.${id}`), sets[id].length] as const;
  return (
    <ListPage at="keys" title={t("access.keys")} sub={t(manager ? "access.keysIntroAll" : "access.keysIntroMine")}>
      <KeysState query={query} />
      <Filters value={at} onChange={setFilter} items={[item("all"), item("soon"), item("off"), item("never")]} />
      <Card
        title={t("access.keys")}
        head={<span className="sub">{t("ui.shownOf", { n: sets[at].length, total: keys.length })}</span>}
      >
        <KeyTable
          name="acc:keys"
          keys={sets[at]}
          owner
          empty={t(keys.length ? "access.noKeysLikeThis" : "access.noKeys")}
        />
      </Card>
    </ListPage>
  );
}
