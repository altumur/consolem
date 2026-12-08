import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createAccessKey, listUnits } from "../../core/api/gen/contract";
import type { AccessKeySecret } from "../../core/api/gen/contract.schemas";
import { ApiError } from "../../core/api/problem";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { hasProfile } from "../../core/kinds/system";
import { meQuery } from "../../core/kinds/queries";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { endOfDay } from "./keyRights";
import { httpsUrl, rtspsUrl } from "./keyUrls";
import { KeysState, KeyTable, useKeys } from "./KeyTable";
import { userOf, type User } from "./model";
import { Card } from "./Page";
import { dateIn, isAdmin } from "./people";

/** Пользователь, «Ключи доступа»: выпуск и отзыв. */
export function UserKeys({ user }: { user: User }) {
  const t = useT();
  const { can } = useSystem();
  const { myId, manager } = useAccess();
  const { query, keys = [] } = useKeys(user.id);
  // Без права на чужие ключи сервер отдаёт только свои
  if (user.id !== myId && !manager) return <div className="nt">{t("access.keysForeign")}</div>;
  const max = query.data?.maxPerUser;
  return (
    <>
      <p className="acc-hint">{t("access.keysHint", { login: user.login })}</p>
      <KeysState query={query} />
      <Card
        title={t("access.keys")}
        head={max !== undefined && <span className="sub">{t("access.keysCount", { n: keys.length, max })}</span>}
      >
        <KeyTable name={`acc:keys:${user.id}`} keys={keys} empty={t("access.noUserKeys")}>
          {can("createAccessKey") && <Issue user={user} count={keys.length} max={max} />}
        </KeyTable>
      </Card>
    </>
  );
}

const NAME_MAX = 100;
function Issue({ user, count, max }: { user: User; count: number; max: number | undefined }) {
  const t = useT();
  const problemText = useProblemText();
  const client = useQueryClient();
  const { timezone } = useSuspenseQuery(meQuery).data;
  const { server, today, admin, manager } = useAccess();
  const [name, setName] = useState("");
  const [until, setUntil] = useState("");
  const [secret, setSecret] = useState<AccessKeySecret | null>(null);
  const issue = useMutation({
    // Секрет не остаётся в кэше запросов
    gcTime: 0,
    mutationFn: () =>
      createAccessKey(user.id, { name: name.trim(), ...(until && { expiresAt: endOfDay(until, timezone) }) }),
    onSuccess: (made) => {
      setName("");
      setUntil("");
      setSecret(made);
      return client.invalidateQueries({ queryKey: ["accessKeys"] });
    },
    onError: (e) => {
      const problem = e instanceof ApiError ? e.problem : undefined;
      const code = problem?.code;
      const field = code === "VALIDATION_FAILED" && (problem?.field ?? problem?.params?.field);
      if (code === "NAME_TAKEN") toast(t("access.keyNameTaken"));
      else if (field === "expiresAt") toast(t("access.keyBadDate"));
      else if (field === "name") toast(t("access.keyLongName"));
      else if (code === "PERMISSION_DENIED") toast(t("access.keyDenied"));
      else if (code === "LIMIT_EXCEEDED" && max !== undefined) toast(t("access.keyLimit", { n: max }));
      else toast(problemText(e));
    },
  });
  const why = !manager
    ? t("access.keyNoRight")
    : isAdmin(server, userOf(server, user.id), today) && !admin
      ? t("access.keyAdminOnly")
      : max !== undefined && count >= max
        ? t("access.keyLimit", { n: max })
        : null;
  return (
    <>
      <div className="ca-foot acc-key-new">
        <input
          maxLength={NAME_MAX}
          placeholder={t("access.keyNameHint")}
          aria-label={t("access.keyName")}
          value={name}
          disabled={!!why}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="acc-key-until">
          {t("access.worksUntil")}{" "}
          <input
            type="date"
            min={dateIn(1, today)}
            value={until}
            disabled={!!why}
            onChange={(e) => setUntil(e.target.value)}
          />
        </label>
        <Button
          small
          primary
          busy={issue.isPending}
          disabled={!!why}
          title={why ?? undefined}
          onClick={() => {
            if (name.trim()) issue.mutate();
            else toast(t("access.keyNoName"));
          }}
        >
          {t("access.issueKey")}
        </Button>
      </div>
      <p className="sub acc-key-why">{why ?? t("access.keyUntilHint")}</p>
      {secret && (
        <Secret
          made={secret}
          login={user.login}
          onClose={() => {
            setSecret(null);
            issue.reset();
          }}
        />
      )}
    </>
  );
}

/** Секрет показывают один раз: окно закрывает только «Готово». */
function Secret({ made, login, onClose }: { made: AccessKeySecret; login: string; onClose: () => void }) {
  const t = useT();
  const { kinds } = useSystem();
  const server = useQuery({
    queryKey: ["units", "accessServer"],
    enabled: hasProfile(kinds, "vms.server/1"),
    queryFn: async () => (await listUnits({ implements: "vms.server/1", limit: 1 })).items[0] ?? null,
  }).data;
  const place = t("access.serverName");
  const https = httpsUrl(made, server?.properties, place);
  const copies: [string, string | null][] = [
    [t("access.keyId"), made.id],
    [t("access.keySecret"), made.secret],
    [t("access.keyRtsps"), rtspsUrl(made, server?.properties, place)],
    [t("access.keyHttps"), https],
  ];
  return (
    <Dialog
      title={t("access.keyNamed", { name: made.name })}
      onClose={() => undefined}
      foot={
        <Button small primary onClick={onClose}>
          {t("access.ready")}
        </Button>
      }
    >
      <div className="nt bk-warn">
        <Icon name="triangle-alert" /> {t("access.secretOnce")}
      </div>
      <div className="acc-key-sec">
        <span className="sub">{t("access.user")}</span>
        <b>{login}</b>
        {copies.map(([label, text]) => (
          <span key={label} style={{ display: "contents" }}>
            <span className="sub">{label}</span>
            {text ? <Copy text={text} label={label} /> : <span className="sub">{t("access.webOff")}</span>}
          </span>
        ))}
      </div>
      <p className="sub">{t("access.keyUrlHint")}</p>
    </Dialog>
  );
}

function Copy({ text, label }: { text: string; label: string }) {
  const t = useT();
  const copy = async () => {
    try {
      // Без https буфера обмена нет
      await navigator.clipboard.writeText(text);
      toast(t("access.copied"));
    } catch {
      toast(t("access.notCopied"));
    }
  };
  return (
    <button type="button" className="cp" aria-label={t("access.copy", { label, text })} onClick={() => void copy()}>
      <span className="cp-val">{text}</span>
      <span className="cp-ic">
        <Icon name="copy" size={16} />
      </span>
    </button>
  );
}
