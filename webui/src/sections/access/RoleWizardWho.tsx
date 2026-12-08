import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { useAccess } from "./AccessProvider";
import { TextField } from "./Controls";
import { toggle } from "./edits";
import { roleOf } from "./model";
import { UserPicker } from "./PickUsers";
import { NEW_USER, UserFields } from "./UserWizard";

const MODES = ["none", "pick", "new"] as const;
/** Кому назначить новую роль. */
export interface Who {
  mode: (typeof MODES)[number];
  groupIds: readonly string[];
  userIds: readonly string[];
  user: typeof NEW_USER;
  until: string;
}
export const NO_ONE: Who = { mode: "none", groupIds: [], userIds: [], user: NEW_USER, until: "" };

interface Props {
  value: Who;
  base: string;
  onChange: (patch: Partial<Who>) => void;
}
export function RoleWizardWho({ value, base, onChange }: Props) {
  const t = useT();
  return (
    <>
      <SameAs value={value} base={base} onChange={onChange} />
      <div className="acc-seg">
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            className={mode === value.mode ? "on" : ""}
            aria-pressed={mode === value.mode}
            onClick={() => onChange({ mode })}
          >
            {t(`access.who.${mode}`)}
          </button>
        ))}
      </div>
      {value.mode === "none" && <p className="acc-hint">{t("access.who.noneHint")}</p>}
      {value.mode === "new" && (
        <UserFields value={value.user} onChange={(patch) => onChange({ user: { ...value.user, ...patch } })} />
      )}
      {value.mode === "pick" && <Pick value={value} onChange={onChange} />}
      {value.mode !== "none" && (
        <>
          <TextField
            type="date"
            label={t("access.roleUntilEmpty")}
            value={value.until}
            onChange={(until) => onChange({ until })}
          />
          {value.groupIds.length > 0 && <p className="acc-hint">{t("access.who.groupTerm")}</p>}
        </>
      )}
    </>
  );
}

function Pick({ value, onChange }: Omit<Props, "base">) {
  const t = useT();
  const { state, myId } = useAccess();
  const total = new Set([
    ...value.userIds,
    ...state.groups.filter((g) => value.groupIds.includes(g.id)).flatMap((g) => g.memberIds),
  ]).size;
  return (
    <>
      <div className="wsec">{t("access.groups")}</div>
      <div className="acc-ulist">
        {state.groups.map((g) => (
          <label key={g.id} className="acc-chk">
            <input
              type="checkbox"
              checked={value.groupIds.includes(g.id)}
              onChange={(e) => onChange({ groupIds: toggle(value.groupIds, g.id, e.target.checked) })}
            />
            <span>
              {g.name}{" "}
              <span className="sub">
                — {t("access.nUsers", { n: g.memberIds.length })}
                {g.roleIds.length > 0 && ` · ${g.roleIds.map((id) => roleOf(state, id)?.name).join(", ")}`}
              </span>
            </span>
          </label>
        ))}
        {!state.groups.length && <p className="sub">{t("access.noGroups")}</p>}
      </div>
      <div className="wsec">{t("access.users")}</div>
      <UserPicker
        pool={state.users.filter((u) => u.id !== myId)}
        picked={new Set(value.userIds)}
        onPick={(ids) => onChange({ userIds: [...ids] })}
        empty={t("access.noUsers")}
      />
      <p className="acc-hint">{t("access.who.total", { n: total })}</p>
    </>
  );
}

/** Роль на основе существующей — назначить тем же. */
function SameAs({ value, base, onChange }: Props) {
  const t = useT();
  const { state, myId } = useAccess();
  const role = base.startsWith("role:") ? roleOf(state, base.slice(5)) : undefined;
  if (!role) return null;
  const groupIds = state.groups.filter((g) => g.roleIds.includes(role.id)).map((g) => g.id);
  const userIds = state.users.filter((u) => u.id !== myId && u.roleIds.includes(role.id)).map((u) => u.id);
  if (!groupIds.length && !userIds.length) return null;
  const done = groupIds.every((id) => value.groupIds.includes(id)) && userIds.every((id) => value.userIds.includes(id));
  return (
    <div className="nt acc-pk-same">
      <div>{t("access.who.same", { name: role.name, groups: groupIds.length, users: userIds.length })}</div>
      {done ? (
        <span className="sub">{t("access.who.sameDone")}</span>
      ) : (
        <Button
          small
          onClick={() =>
            onChange({
              mode: "pick",
              groupIds: [...new Set([...value.groupIds, ...groupIds])],
              userIds: [...new Set([...value.userIds, ...userIds])],
            })
          }
        >
          {t("access.who.sameDo")}
        </Button>
      )}
    </div>
  );
}
