import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { revokeAccessKey } from "../../core/api/gen/contract";
import type { AccessKey } from "../../core/api/gen/contract.schemas";
import { scheduleDelete, useDeletions } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { keysQuery } from "./data";
import { keyEndsSoon } from "./issues";
import { canRevoke } from "./keyRights";
import { List } from "./List";
import { userOf } from "./model";
import { daysTo, isAdmin } from "./people";
import { NodeLink } from "./UserParts";
import { useDate, useMoment } from "./useWords";

const pendingId = (key: AccessKey) => `akey:${key.id}`;
/** Ключи без тех, что ждут отзыва. */
export function useKeys(userId?: string) {
  const { can, limits } = useSystem();
  const query = useQuery({ ...keysQuery(limits.pageMax, userId), enabled: can("listAccessKeys") });
  const waiting = useDeletions().flatMap((p) => p.ids);
  return { query, keys: query.data?.items.filter((k) => !waiting.includes(pendingId(k))) };
}

interface Props {
  keys: readonly AccessKey[];
  empty: string;
  /** Имя списка */
  name: string;
  /** Показать, чей ключ */
  owner?: boolean;
  /** Под строками */
  children?: ReactNode;
}
export function KeyTable({ name, keys, empty, owner = false, children }: Props) {
  const t = useT();
  const { server } = useAccess();
  const [revoking, setRevoking] = useState<AccessKey | null>(null);
  return (
    <>
      <List
        name={name}
        className="ca-tbl acc-key-tbl"
        unit="access.unit.keys"
        items={keys}
        text={(k) => [k.name, k.id, userOf(server, k.userId)?.login, k.createdBy]}
        placeholder={t(owner ? "access.findKeyUser" : "access.findKey")}
        empty={empty}
        extra={children}
        head={() => (
          <tr>
            {owner && <th>{t("access.user")}</th>}
            <th>{t("access.key")}</th>
            <th>{t("access.keyState")}</th>
            <th>{t("access.lastLogin")}</th>
            <th />
          </tr>
        )}
        row={(k) => <KeyRow key={k.id} item={k} owner={owner} onRevoke={() => setRevoking(k)} />}
      />
      {revoking && <Revoke item={revoking} onClose={() => setRevoking(null)} />}
    </>
  );
}

function KeyRow({ item, owner, onRevoke }: { item: AccessKey; owner: boolean; onRevoke: () => void }) {
  const t = useT();
  const date = useDate();
  const moment = useMoment();
  const { can } = useSystem();
  const access = useAccess();
  const { server, today } = access;
  const user = userOf(server, item.userId);
  const mayRevoke = can("revokeAccessKey") && canRevoke(item, access, isAdmin(server, user, today));
  const soon = keyEndsSoon(item, today);
  const text =
    item.state === "active"
      ? t("access.keyWorks")
      : item.state === "expired"
        ? t("access.keyExpired")
        : t("access.keyUserOff");
  return (
    <tr className={item.state === "active" ? "" : "acc-key-dim"}>
      {owner && (
        <td>
          {user ? (
            <NodeLink node={`user:${user.id}`} tab="keys">
              {user.login}
            </NodeLink>
          ) : (
            <span className="sub">{item.userId}</span>
          )}
        </td>
      )}
      <td>
        <b>{item.name}</b>
        <small className="sub acc-key-id">{item.id}</small>
        <small className="sub">
          {[t("access.keyIssued", { date: date(item.createdAt) }), item.createdBy].filter(Boolean).join(", ")}
        </small>
      </td>
      <td>
        <span
          className={item.state === "active" ? "acc-key-st" : "acc-key-st off"}
          title={item.state === "userDisabled" ? t("access.keyUserOffHint") : undefined}
        >
          {text}
        </span>
        <small>
          <span className={soon ? "acc-key-soon" : "sub"}>
            <KeyEnd item={item} soon={soon} />
          </span>
        </small>
      </td>
      <td>{item.lastUsedAt ? moment(item.lastUsedAt) : <span className="sub">{t("access.never")}</span>}</td>
      <td className="ca-x">
        {mayRevoke && (
          <Button
            small
            className="btn-icon"
            aria-label={t("access.revokeKey", { name: item.name })}
            title={t("access.revokeTip")}
            onClick={onRevoke}
          >
            <Icon name="trash" />
          </Button>
        )}
      </td>
    </tr>
  );
}

function KeyEnd({ item, soon }: { item: AccessKey; soon: boolean }) {
  const t = useT();
  const day = useDate();
  const { today } = useAccess();
  if (!item.expiresAt) return t("access.keyForever");
  const date = day(item.expiresAt);
  if (item.state === "expired") return date;
  const n = daysTo(item.expiresAt, today);
  if (!soon) return t("access.until", { date });
  return n ? t("access.keySoonDays", { date, n }) : t("access.keySoonToday", { date });
}

function Revoke({ item, onClose }: { item: AccessKey; onClose: () => void }) {
  const t = useT();
  const problemText = useProblemText();
  const client = useQueryClient();
  const { server } = useAccess();
  const login = userOf(server, item.userId)?.login ?? "";
  const revoke = async () => {
    try {
      await revokeAccessKey(item.id);
      toast(t("access.keyRevoked", { name: item.name }));
    } catch (e) {
      toast(problemText(e));
    }
    await client.invalidateQueries({ queryKey: ["accessKeys"] });
  };
  return (
    <Confirm
      title={t("access.revokeAsk")}
      action={t("access.revoke")}
      danger
      count={1}
      onClose={onClose}
      onConfirm={() =>
        scheduleDelete([pendingId(item)], t("access.keyNamed", { name: item.name }), () => void revoke())
      }
    >
      <ul className="bk-del">
        <li>{t("access.revokeNote1", { name: item.name, login })}</li>
        <li>{t("access.revokeNote2")}</li>
        <li>{t("access.revokeNote3")}</li>
      </ul>
    </Confirm>
  );
}

/** Ключи читаются или не прочитаны. */
export function KeysState({ query }: { query: ReturnType<typeof useKeys>["query"] }) {
  const t = useT();
  const problemText = useProblemText();
  if (query.isPending) return <p className="sub">{t("access.keysLoading")}</p>;
  if (!query.error) return null;
  return (
    <div className="nt err">
      {t("access.keysUnread", { reason: problemText(query.error) })}{" "}
      <Button small onClick={() => void query.refetch()}>
        {t("common.retry")}
      </Button>
    </div>
  );
}
