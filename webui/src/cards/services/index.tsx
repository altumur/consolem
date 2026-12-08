import { useId } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import type { ProfileCard } from "../../core/kinds/card";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Switch } from "../../form/Field";
import { UnitCard, UnitFields } from "../../form/UnitCard";
import { useUnitSchema } from "../../form/useUnitSchema";
import { Card } from "../../ui/Card";

/** Почта: вкладки «SMTP» и «Получатели». */
function EmailCard({ unit, tab }: { unit: Unit; tab: string }) {
  const t = useT();
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  const common = { unit, schema };
  if (tab === "params")
    return (
      <Card title={t("svc.email.to")}>
        <UnitFields {...common} fields={["from", "to"]} />
      </Card>
    );
  return (
    <UnitCard {...common} title={t("svc.email.smtp")} fields={["name", "mode", "smtp", "port"]}>
      <Ssl unit={unit} />
    </UnitCard>
  );
}

function Ssl({ unit }: { unit: Unit }) {
  const t = useT();
  const id = useId();
  const { can } = useSystem();
  const path = ["properties", "ssl"];
  const on = useDrafts((s) => shown(unit, s.drafts[unit.uid], path)) === true;
  return (
    <div className="ln">
      <div id={id}>{t("svc.email.ssl")}</div>
      <Switch on={on} labelId={id} disabled={!can("patchUnit")} onChange={() => editUnit(unit, path, !on)} />
    </div>
  );
}

/** Шлюз SMS. */
function SmsCard({ unit }: { unit: Unit }) {
  const t = useT();
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  return (
    <UnitCard
      unit={unit}
      schema={schema}
      title={t("svc.sms")}
      fields={["name", "gateway"]}
      labels={{ gateway: t("svc.sms.gateway") }}
    >
      <p className="sub">{t("svc.sms.about")}</p>
    </UnitCard>
  );
}

/** Агент экспорта: папки, формат, вход в сетевую папку. */
function ExportCard({ unit }: { unit: Unit }) {
  const t = useT();
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  const formats = { ...schema.properties?.["format"], enum: ["MP4", "AVI"] };
  return (
    <UnitCard
      unit={unit}
      schema={{ ...schema, properties: { ...schema.properties, format: formats } }}
      title={t("svc.export")}
      fields={["name", "path", "framesPath", "format"]}
      labels={{ path: t("svc.export.path"), framesPath: t("svc.export.frames") }}
      hints={{ framesPath: <div className="bk-hint">{t("svc.export.framesHint")}</div> }}
    >
      <UnitFields
        unit={unit}
        schema={schema}
        fields={["login", "password"]}
        labels={{ login: t("svc.export.login"), password: t("svc.export.password") }}
        grid="g exp-net"
        lead={
          <div className="g-full">
            <b>{t("svc.export.net")}</b>
            <div className="bk-hint">{t("svc.export.netHint")}</div>
          </div>
        }
      />
      <p className="sub">{t("svc.export.about")}</p>
    </UnitCard>
  );
}

const main = { id: "gen", label: "svc.export.tab" } as const;
export const serviceCards: ProfileCard[] = [
  {
    for: "kind:email",
    tabs: () => [
      { id: "gen", label: "svc.email.smtp" },
      { id: "params", label: "svc.email.to" },
    ],
    Card: EmailCard,
  },
  { for: "kind:sms", tabs: () => [{ id: "gen", label: "svc.sms.tab" }], Card: SmsCard },
  { for: "kind:export", tabs: () => [main], Card: ExportCard },
];
