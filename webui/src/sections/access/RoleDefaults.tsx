import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import { Labeled, LevelSelect } from "./Controls";
import { patchRole } from "./edits";
import { reveal, useFlashKey } from "./flash";
import { byDefault } from "./levels";
import type { AccessRole } from "./model";
import { Card } from "./Page";
import { classParts } from "./parts";
import { useLabel, useWords } from "./useWords";

/** Роль, «По умолчанию»: что роль даёт на объект, если папки и исключение молчат. */
export function RoleDefaults({ role, locked }: { role: AccessRole; locked: boolean }) {
  const t = useT();
  const { change } = useAccess();
  const noCameras = !role.global.unr && (role.kindAccess["cam"] ?? "FORBID") === "FORBID";
  return (
    <>
      {role.global.unr && <div className="nt">{t("access.adminDevices")}</div>}
      {noCameras && <div className="nt">{t("access.noCameras")}</div>}
      <p className="acc-hint">{t("access.defaultsHint")}</p>
      <Card title={t("access.defaultRights")}>
        <DefaultLevels
          role={role}
          locked={locked}
          onChange={(cls, level) =>
            change(patchRole(role.id, (r) => ({ kindAccess: { ...r.kindAccess, [cls]: level } })))
          }
        />
      </Card>
    </>
  );
}

interface Props {
  role: AccessRole;
  locked: boolean;
  onChange: (cls: string, level: string) => void;
}
export function DefaultLevels({ role, locked, onChange }: Props) {
  const label = useLabel();
  const words = useWords();
  const flash = useFlashKey();
  const {
    world: { rules },
  } = useAccess();
  return classParts(rules.defaults).map(([part, list]) => (
    <div key={part}>
      <div className="acc-fgrp-h">{label("part", part)}</div>
      <div className="g acc-g3">
        {list.map((cls) => (
          <div
            key={cls}
            className={flash === `def|${role.id}|${cls}` ? "acc-flash" : undefined}
            ref={flash === `def|${role.id}|${cls}` ? reveal : undefined}
          >
            <Labeled label={words.cls(cls)}>
              {(id) => (
                <LevelSelect
                  id={id}
                  cls={cls}
                  value={byDefault(rules, role, cls)}
                  disabled={locked}
                  onChange={(level) => onChange(cls, level)}
                />
              )}
            </Labeled>
          </div>
        ))}
      </div>
    </div>
  ));
}
