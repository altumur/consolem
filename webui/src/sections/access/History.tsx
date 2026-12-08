import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { useIntl } from "react-intl";
import { listAccessHistory } from "../../core/api/gen/contract";
import type { ListAccessHistoryParams } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { Card } from "./Page";

/** История изменений роли, человека или группы. */
export function History({ about }: { about: { roleId?: string; userId?: string; groupId?: string } }) {
  const t = useT();
  const { formatDate } = useIntl();
  const { limits } = useSystem();
  const [typed, setTyped] = useState("");
  const q = useDeferredValue(typed.trim());
  const list = useInfiniteQuery({
    queryKey: ["access", "history", q],
    placeholderData: keepPreviousData,
    initialPageParam: "",
    queryFn: ({ pageParam }) => {
      const ask: ListAccessHistoryParams = {
        limit: limits.pageMax,
        ...(pageParam && { cursor: pageParam }),
        ...(q && { q }),
      };
      return listAccessHistory(ask);
    },
    getNextPageParam: (page) => page.nextCursor,
  });
  const rows = (list.data?.pages ?? [])
    .flatMap((p) => p.items)
    .filter((x) =>
      about.roleId
        ? x.roleId === about.roleId || x.roleIds?.includes(about.roleId)
        : about.userId
          ? x.userId === about.userId
          : x.groupId === about.groupId,
    );
  return (
    <Card title={t("access.historyTitle")}>
      <div className="sq lst-sq">
        <span className="sq-lead">
          <Icon name="search" />
        </span>
        <input
          type="text"
          value={typed}
          placeholder={t("access.findHistory")}
          aria-label={t("access.findHistory")}
          onChange={(e) => setTyped(e.target.value)}
        />
      </div>
      {rows.length > 0 ? (
        <table className="acc-tbl">
          <thead>
            <tr>
              <th>{t("access.when")}</th>
              <th>{t("access.who")}</th>
              <th>{t("access.what")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.id}>
                <td style={{ whiteSpace: "nowrap" }}>{formatDate(x.at, { dateStyle: "short", timeStyle: "short" })}</td>
                <td>{x.actor}</td>
                <td>{x.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        !list.isPending && <p className="sub">{t(q ? "common.nothing" : "access.noHistory")}</p>
      )}
      {list.hasNextPage && (
        <Button small busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {t("common.more")}
        </Button>
      )}
    </Card>
  );
}
