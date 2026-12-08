import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { Dialog } from "../../ui/Dialog";
import { Icon } from "../../ui/Icon";
import { useAccess } from "./AccessProvider";
import { Filters, Foot, TextField } from "./Controls";
import { roleOf, type User } from "./model";
import { allRoleIds, isPast } from "./people";
import { LdapChip } from "./UserParts";
import { type Ids } from "./Picks";

const MAX = 300;
interface ListProps {
  pool: readonly User[];
  picked: Ids;
  onPick: (ids: Ids) => void;
  empty: string;
}
/** Люди с галочками: поиск и отборы. */
export function UserPicker({ pool, picked, onPick, empty }: ListProps) {
  const t = useT();
  const { state } = useAccess();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const noRoles = (u: User) => !allRoleIds(state, u).length;
  const tests: Record<string, (u: User) => boolean> = {
    all: () => true,
    picked: (u) => picked.has(u.id),
    none: noRoles,
    ldap: (u) => !!u.catalogId,
    local: (u) => !u.catalogId,
  };
  const labels: Record<string, string> = {
    all: t("access.all"),
    picked: t("access.pickedOnes"),
    none: t("access.filter.noRoles"),
    ldap: "LDAP",
    local: t("access.local"),
  };
  const word = q.trim().toLowerCase();
  const found = pool.filter(
    (u) => (tests[filter] ?? noRoles)(u) && (!word || `${u.login}\n${u.name}`.toLowerCase().includes(word)),
  );
  const all = found.length > 0 && found.every((u) => picked.has(u.id));
  const turn = (ids: readonly string[], on: boolean) => {
    const next = new Set(picked);
    for (const id of ids)
      if (on) next.add(id);
      else next.delete(id);
    onPick(next);
  };
  return (
    <>
      <div className="sq lst-sq">
        <span className="sq-lead">
          <Icon name="search" />
        </span>
        <input
          type="text"
          value={q}
          placeholder={t("access.loginOrName")}
          aria-label={t("access.loginOrName")}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <Filters
        value={filter}
        onChange={setFilter}
        items={Object.entries(tests).map(([id, test]) => [id, labels[id] ?? id, pool.filter(test).length] as const)}
      />
      <div className="acc-ad-h">
        <span className="sub">{t("access.found", { n: found.length })}</span>
        {found.length > 0 && (
          <button
            type="button"
            className="lk lk-act"
            onClick={() =>
              turn(
                found.map((u) => u.id),
                !all,
              )
            }
          >
            {all ? t("access.pickNone") : t("access.pickFound", { n: found.length })}
          </button>
        )}
      </div>
      <div className="acc-ulist">
        {found.slice(0, MAX).map((u) => (
          <label key={u.id} className="acc-chk">
            <input type="checkbox" checked={picked.has(u.id)} onChange={(e) => turn([u.id], e.target.checked)} />
            <span>
              {u.login} <LdapChip user={u} />{" "}
              <span className="sub">
                {[
                  u.name,
                  allRoleIds(state, u)
                    .map((id) => roleOf(state, id)?.name)
                    .join(", "),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
          </label>
        ))}
        {found.length > MAX && <p className="sub">{t("access.firstShown", { n: MAX })}</p>}
        {!found.length && <p className="sub">{pool.length ? t("common.nothing") : empty}</p>}
      </div>
    </>
  );
}

interface Props {
  title: string;
  pool: readonly User[];
  empty: string;
  /** Спросить срок роли */
  term?: boolean;
  note?: ReactNode;
  /** false — правка не прошла, окно остаётся */
  onDone: (ids: string[], until: string | null) => boolean;
  onClose: () => void;
}
/** «Добавить пользователей…» */
export function PickUsersDialog({ title, pool, empty, term = false, note, onDone, onClose }: Props) {
  const t = useT();
  const { today } = useAccess();
  const [picked, setPicked] = useState<Ids>(new Set());
  const [until, setUntil] = useState("");
  const past = isPast(until, today);
  return (
    <Dialog
      title={title}
      wide
      onClose={onClose}
      foot={
        <Foot
          action={t("access.toDraftN", { n: picked.size })}
          disabled={!picked.size || past}
          onClose={onClose}
          onDone={() => {
            if (onDone([...picked], until || null)) onClose();
          }}
        />
      }
    >
      <UserPicker pool={pool} picked={picked} onPick={setPicked} empty={empty} />
      {term && (
        <div style={{ maxWidth: 320, marginBlockStart: 12 }}>
          <TextField
            type="date"
            label={t("access.roleUntilEmpty")}
            value={until}
            error={past ? t("access.datePast") : null}
            onChange={setUntil}
          />
        </div>
      )}
      {note && <p className="acc-hint">{note}</p>}
    </Dialog>
  );
}
