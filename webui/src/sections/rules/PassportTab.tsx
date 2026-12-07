import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { useIntl } from "react-intl";
import { listAccessUsers } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Chips } from "../../form/Chips";
import { RefField } from "../../form/RefField";
import { asFields } from "../../form/schema";
import { Suggest } from "../../ui/Suggest";
import type { EditProps } from "./editor/ConfigTab";
import { Card } from "./parts";
import { useRoles } from "./queries";

/** Вкладка «Паспорт»: чьё правило, зачем и где работает. */
export function PassportTab({ content: c, rule, error, onChange }: EditProps) {
  const t = useT();
  const intl = useIntl();
  const id = useId();
  const { can, kinds } = useSystem();
  const roles = useRoles();
  const users = useQuery({
    queryKey: ["access", "logins"],
    enabled: can("listAccessUsers"),
    queryFn: async () => (await listAccessUsers()).items.map((u) => u.login),
  });
  const labels = [...kinds.values()]
    .filter((k) => k.implements?.includes("vms.server/1"))
    .flatMap((k) => asFields(k.schema).properties?.["labels"]?.items?.examples ?? [])
    .map(String);
  const stamp = (at: string, by: string) => `${by}, ${intl.formatDate(at, { dateStyle: "short", timeStyle: "short" })}`;
  return (
    <Card title={t("rules.pass")} error={error?.place === "passport" ? error.text : undefined}>
      <div className="g">
        <div>
          <label htmlFor={`${id}o`}>{t("rules.f.owner")}</label>
          <Suggest
            id={`${id}o`}
            className={undefined}
            value={c.owner}
            options={users.data ?? []}
            onChange={(owner) => onChange({ ...c, owner })}
          />
        </div>
        <div>
          <label htmlFor={`${id}p`}>{t("rules.f.purpose")}</label>
          <input
            id={`${id}p`}
            type="text"
            value={c.purpose}
            placeholder={t("rules.pass.purposeHint")}
            onChange={(e) => onChange({ ...c, purpose: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor={`${id}s`}>{t("rules.f.server")}</label>
          <RefField
            id={`${id}s`}
            schema={{ "x-ref": { implements: ["vms.server/1"] } }}
            value={c.serverId ? [c.serverId] : []}
            multiple={false}
            bad={error?.place === "passport"}
            self={null}
            onChange={([uid]) => onChange({ ...c, serverId: uid ?? null })}
          />
        </div>
        <div>
          <label htmlFor={`${id}r`}>{t("rules.f.role")}</label>
          <select
            id={`${id}r`}
            value={c.runAsRoleId ?? ""}
            onChange={(e) => onChange({ ...c, runAsRoleId: e.target.value || null })}
          >
            <option value="">{t("rules.roleSystem")}</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{t("rules.f.labels")}</label>
          <Chips
            label={t("rules.f.labels")}
            options={[...new Set(labels)].map((x) => ({ id: x, label: x }))}
            value={c.labels ?? []}
            onChange={(next) => onChange({ ...c, labels: next })}
          />
        </div>
        {rule && (
          <>
            <div>
              <label htmlFor={`${id}c`}>{t("rules.pass.created")}</label>
              <input id={`${id}c`} type="text" readOnly disabled value={stamp(rule.createdAt, rule.createdBy)} />
            </div>
            <div>
              <label htmlFor={`${id}m`}>{t("rules.pass.changed")}</label>
              <input id={`${id}m`} type="text" readOnly disabled value={stamp(rule.changedAt, rule.changedBy)} />
            </div>
          </>
        )}
      </div>
      <p className="sub">{t("rules.pass.roleHint")}</p>
    </Card>
  );
}
