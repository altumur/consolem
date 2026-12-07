import { useDomainChoice } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import { LevelSelect } from "./Controls";
import { withCell } from "./edits";
import type { AccessRole } from "./model";
import { Card } from "./Page";
import { letsIn } from "./people";
import { CAMERAS, wizardFolders } from "./roleBase";
import { DefaultLevels } from "./RoleDefaults";
import { Features, Globals } from "./RoleFunctions";
import { useWords } from "./useWords";

interface Props {
  role: AccessRole;
  /** Права взяты у роли: часть не копируется */
  fromRole: boolean;
  onChange: (patch: Partial<AccessRole>) => void;
}
export function RoleWizardRights({ role, fromRole, onChange }: Props) {
  const t = useT();
  const words = useWords();
  const domain = useDomainChoice();
  const {
    world: { rules, folders },
  } = useAccess();
  const global = (patch: object) => onChange({ global: { ...role.global, ...patch } });
  return (
    <>
      {fromRole && <div className="nt">{t("access.notCopiedRights")}</div>}
      {!letsIn(role) && <div className="nt err">{t("access.noLoginRight")}</div>}
      <Features role={role} locked={false} onChange={(feat) => global({ feat })} />
      <Globals role={role} locked={false} onChange={(key, level) => global({ [key]: level })} />
      <Card title={t("access.defaultRights")}>
        <DefaultLevels
          role={role}
          locked={false}
          onChange={(cls, level) => onChange({ kindAccess: { ...role.kindAccess, [cls]: level } })}
        />
      </Card>
      {rules.folderClasses.includes(CAMERAS) && (
        <Card title={t("access.camerasByFolder")}>
          <div className="acc-wz-grp">
            <table className="acc-tbl">
              <tbody>
                {wizardFolders(folders, domain).map((f) => (
                  <tr key={f.id}>
                    <td style={{ paddingInlineStart: 8 + f.depth * 16 }}>{words.place(f.id)}</td>
                    <td className="acc-sel">
                      <LevelSelect
                        cls={CAMERAS}
                        label={f.name}
                        unset={t("common.notSet")}
                        value={role.folderAccess[f.id]?.[CAMERAS] ?? ""}
                        onChange={(level) =>
                          onChange({ folderAccess: withCell(role.folderAccess, f.id, CAMERAS, level) })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
