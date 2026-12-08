import { useQuery } from "@tanstack/react-query";
import { listAccessHistory } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { readAll } from "./data";
import { List } from "./List";
import { Card } from "./Page";
import { useMoment } from "./useWords";

/** История изменений роли, человека или группы. */
export function History({ about }: { about: { roleId?: string; userId?: string; groupId?: string } }) {
  const t = useT();
  const moment = useMoment();
  const { limits } = useSystem();
  const list = useQuery({
    queryKey: ["access", "history"],
    queryFn: () => readAll(listAccessHistory, limits.pageMax),
  });
  const rows = (list.data ?? []).filter((x) =>
    about.roleId
      ? x.roleId === about.roleId || x.roleIds?.includes(about.roleId)
      : about.userId
        ? x.userId === about.userId
        : x.groupId === about.groupId,
  );
  return (
    <Card title={t("access.historyTitle")}>
      {list.isPending ? (
        <p className="sub">{t("common.loading")}</p>
      ) : (
        <List
          name={`acc:history:${about.roleId ?? about.userId ?? about.groupId ?? ""}`}
          items={rows}
          unit="access.unit.entries"
          text={(x) => [moment(x.at), x.actor, x.text]}
          placeholder={t("access.findHistory")}
          empty={t("access.noHistory")}
          head={() => (
            <tr>
              <th>{t("access.when")}</th>
              <th>{t("access.who")}</th>
              <th>{t("access.what")}</th>
            </tr>
          )}
          row={(x) => (
            <tr key={x.id}>
              <td className="sub acc-num" style={{ width: 140 }}>
                {moment(x.at)}
              </td>
              <td className="sub">{x.actor}</td>
              <td>{x.text}</td>
            </tr>
          )}
        />
      )}
    </Card>
  );
}
