import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { useAccess } from "./AccessProvider";
import { Labeled, SwitchLine, TextField } from "./Controls";
import { patchGlobal, patchRole, toggle, without } from "./edits";
import { featureParts } from "./parts";
import { equal, roleOf, type AccessRole } from "./model";
import { Card } from "./Page";
import { isEmptyRole, letsIn, LOGIN_RIGHT, USERS_RIGHT } from "./people";
import { useAccessReference, useLabel, useNote } from "./useWords";

interface Props {
  role: AccessRole;
  locked: boolean;
}
/** Роль, «Функции»: что роль даёт в системе, кроме устройств. */
export function RoleFunctions({ role, locked }: Props) {
  const t = useT();
  const { feature } = useSystem();
  const { server } = useAccess();
  const [setting, setSetting] = useState(false);
  if (role.global.unr) return <div className="nt">{t("access.adminHasAll")}</div>;
  const touched = !equal(roleOf(server, role.id)?.global, role.global);
  if (isEmptyRole(role) && !setting && !locked && !touched)
    return (
      <div className="card">
        <div className="cb acc-empty">
          <p>{t("access.emptyRole")}</p>
          <Button primary onClick={() => setSetting(true)}>
            {t("access.set")}
          </Button>
        </div>
      </div>
    );
  return (
    <>
      {!letsIn(role) && <div className="nt err">{t("access.noLoginRight")}</div>}
      <Features role={role} locked={locked} />
      <Globals role={role} locked={locked} />
      {feature("accessUserRights") && <UserRights role={role} locked={locked} />}
      <Limits role={role} locked={locked} />
    </>
  );
}

export function Features({ role, locked, onChange }: Props & { onChange?: (feat: string[]) => void }) {
  const t = useT();
  const label = useLabel();
  const note = useNote();
  const { features } = useAccessReference();
  const { change, admin } = useAccess();
  const [asking, setAsking] = useState(false);
  const put = (feat: string[]) => (onChange ? onChange(feat) : change(patchGlobal(role.id, () => ({ feat }))));
  return (
    <Card title={t("access.featureAccess")}>
      <div className="acc-feats acc-g2">
        {featureParts(features).map(([part, codes]) => (
          <div className="acc-fgrp" key={part}>
            <div className="acc-fgrp-h">{label("part", part)}</div>
            {codes.map((code) => (
              <SwitchLine
                key={code}
                on={role.global.feat.includes(code)}
                label={label("feature", code)}
                disabled={locked || (code === USERS_RIGHT && !admin)}
                note={note("featureNote", code)}
                onChange={(on) => {
                  if (!on && code === LOGIN_RIGHT && !onChange) setAsking(true);
                  else put(toggle(role.global.feat, code, on));
                }}
              />
            ))}
          </div>
        ))}
      </div>
      {asking && (
        <Confirm
          title={t("access.forbidLoginAsk")}
          action={t("access.forbid")}
          danger
          onClose={() => setAsking(false)}
          onConfirm={() => put(toggle(role.global.feat, LOGIN_RIGHT, false))}
        >
          {t("access.forbidLoginNote", { name: role.name })}
        </Confirm>
      )}
    </Card>
  );
}

export function Globals({ role, locked, onChange }: Props & { onChange?: (key: string, level: string) => void }) {
  const t = useT();
  const label = useLabel();
  const { globals } = useAccessReference();
  const { change } = useAccess();
  const values = role.global as unknown as Record<string, string>;
  const put = (key: string, level: string) =>
    onChange ? onChange(key, level) : change(patchGlobal(role.id, () => ({ [key]: level })));
  return (
    <Card title={t("access.mapsAlerts")}>
      <div className="g acc-g3">
        {globals.map(({ key, levels }) => (
          <Labeled key={key} label={label("global", key)}>
            {(id) => (
              <GlobalSelect
                id={id}
                cls={levels}
                value={values[key] ?? ""}
                disabled={locked}
                onChange={(v) => put(key, v)}
              />
            )}
          </Labeled>
        ))}
      </div>
    </Card>
  );
}
function GlobalSelect({
  id,
  cls,
  value,
  disabled,
  onChange,
}: {
  id: string;
  cls: string;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  const label = useLabel();
  const { levels } = useAccessReference();
  return (
    <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {(levels[cls] ?? []).map((code) => (
        <option key={code} value={code}>
          {label(`level.${cls}`, code)}
        </option>
      ))}
    </select>
  );
}

function UserRights({ role, locked }: Props) {
  const t = useT();
  const label = useLabel();
  const { change } = useAccess();
  return (
    <Card title={t("access.userRights")}>
      <div className="g">
        <Labeled label={t("access.level")}>
          {(id) => (
            <select
              id={id}
              value={role.global.ur}
              disabled={locked}
              onChange={(e) =>
                change(patchGlobal(role.id, () => ({ ur: e.target.value as AccessRole["global"]["ur"] })))
              }
            >
              {["NO", "DEV", "ALL"].map((code) => (
                <option key={code} value={code}>
                  {label("level.ur", code)}
                </option>
              ))}
            </select>
          )}
        </Labeled>
        <p className="sub">{t("access.userRightsNote")}</p>
      </div>
    </Card>
  );
}

function Limits({ role, locked }: Props) {
  const t = useT();
  const label = useLabel();
  const note = useNote();
  const { feature } = useSystem();
  const { restrictions } = useAccessReference();
  const { change } = useAccess();
  const { depth, restr } = role.global;
  const bans = feature("accessRestrictions") ? restrictions : [];
  if (!feature("accessDepth") && !feature("accessSupervision") && !bans.length) return null;
  return (
    <Card title={t("access.limits")}>
      <div className="g">
        {feature("accessDepth") && (
          <TextField
            type="number"
            min={0}
            label={t("access.depth")}
            value={String(Math.round(depth / 24))}
            disabled={locked}
            onChange={(days) =>
              change(patchGlobal(role.id, () => ({ depth: Math.max(0, Math.round(Number(days))) * 24 })))
            }
          />
        )}
        {feature("accessSupervision") && (
          <Supervision
            role={role}
            locked={locked}
            onChange={(supervision) => change(patchRole(role.id, () => ({ supervision })))}
          />
        )}
      </div>
      {bans.length > 0 && (
        <div className="acc-feats" style={{ marginBlockStart: 10 }}>
          {bans.map((code) => (
            <SwitchLine
              key={code}
              on={restr[code] === true}
              label={label("restriction", code)}
              note={note("restrictionNote", code)}
              disabled={locked}
              onChange={(on) =>
                change(
                  patchGlobal(role.id, (g) => ({ restr: on ? { ...g.restr, [code]: true } : without(g.restr, code) })),
                )
              }
            />
          ))}
        </div>
      )}
    </Card>
  );
}

/** Кто подтверждает вход и экспорт. */
export function Supervision({ role, locked, onChange }: Props & { onChange: (s: AccessRole["supervision"]) => void }) {
  const t = useT();
  const { state } = useAccess();
  const s = role.supervision;
  const check = (key: "login" | "export", text: string) => (
    <label className="acc-chk">
      <input
        type="checkbox"
        checked={s[key]}
        disabled={locked || !s.roleId}
        onChange={(e) => onChange({ ...s, [key]: e.target.checked })}
      />{" "}
      {text}
    </label>
  );
  return (
    <Labeled label={t("access.supervision")}>
      {(id) => (
        <>
          <select
            id={id}
            value={s.roleId ?? ""}
            disabled={locked}
            onChange={(e) => {
              const roleId = e.target.value || null;
              onChange({ roleId, login: !!roleId && (s.login || !s.export), export: !!roleId && s.export });
            }}
          >
            <option value="">{t("access.notNeeded")}</option>
            {state.roles
              .filter((r) => r.id !== role.id)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {t("access.roleNamed", { name: r.name })}
                </option>
              ))}
          </select>
          <div className="acc-chips" style={{ marginBlockStart: 6 }}>
            {check("login", t("access.signIn"))}
            {check("export", t("access.export"))}
          </div>
        </>
      )}
    </Labeled>
  );
}
