import { useState } from "react";
import type { ActionDescriptor, Unit } from "../../core/api/gen/contract.schemas";
import { same, shown } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { CommandDialog, useRunAction } from "../../form/Commands";
import { FieldList } from "../../form/FieldList";
import { PasswordInput } from "../../form/PasswordInput";
import type { FieldSchema } from "../../form/schema";
import { UnitField } from "../../form/SchemaFields";
import { ReadOnly } from "../../form/UnitCard";
import { Button } from "../../ui/Button";
import { Labelled } from "../../ui/Labelled";

const string = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

interface Props {
  unit: Unit;
  schema: FieldSchema;
  editing: boolean;
}
/** Подключение IP-сервера. Производителя, модель, адрес и порт меняет «Заменить устройство…». */
export function Connection({ unit, schema, editing }: Props) {
  return editing ? <Form unit={unit} schema={schema} /> : <View unit={unit} schema={schema} />;
}

function View({ unit, schema }: Omit<Props, "editing">) {
  const t = useT();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const value = (name: string) => shown(unit, draft, ["properties", name]);
  const get = (name: string) => string(value(name));
  const row = (id: string, label: string, text: string) => ({
    id,
    label,
    value: text,
    changed: !same(value(id), unit.properties[id]),
  });
  const { vendor, model, modelDisplayName, ip, port } = unit.properties;
  const address = ip && schema.properties?.["port"] ? `${string(ip)}:${string(port) || "80"}` : string(ip);
  const isSet = get("password") !== "" || unit.secrets?.["password"] === true;
  const rows = [
    row("vendor", t("add.f.vendor"), string(vendor)),
    row("model", t("add.f.model"), string(model)),
    modelDisplayName !== undefined && row("modelDisplayName", t("ips.conn.modelName"), string(modelDisplayName)),
    schema.properties?.["ip"] && row("ip", t("cam.conn.address"), address),
    row("login", t("add.f.login"), get("login") || t("add.auto")),
    {
      ...row("password", t("add.f.password"), ""),
      value: isSet ? "••••" : <span className="cs-empty">{t("cam.conn.noPassword")}</span>,
    },
    row("mac", "MAC", get("mac") || "—"),
  ];
  return <FieldList rows={rows.filter((r) => r !== false && r !== undefined)} />;
}

function Form({ unit, schema }: Omit<Props, "editing">) {
  const t = useT();
  const { kinds, can } = useSystem();
  const [replacing, setReplacing] = useState<ActionDescriptor | null>(null);
  const replace = kinds.get(unit.kind)?.actions?.find((a) => a.id === "replace");
  const password = useDrafts((s) => string(shown(unit, s.drafts[unit.uid], ["properties", "password"])));
  const { vendor, model, modelDisplayName, ip, port, mac } = unit.properties;
  const login = schema.properties?.["login"];
  return (
    <>
      <div className="g cam-conn">
        <ReadOnly label={t("add.f.vendor")} value={string(vendor)} />
        <ReadOnly label={t("add.f.model")} value={string(model)} />
        {modelDisplayName !== undefined && (
          <ReadOnly label={t("ips.conn.modelName")} value={string(modelDisplayName)} />
        )}
        {schema.properties?.["ip"] && <ReadOnly label={t("add.f.ip")} value={string(ip)} />}
        {schema.properties?.["port"] && <ReadOnly label={t("add.f.port")} value={string(port) || "80"} />}
        {login && (
          <UnitField
            unit={unit}
            parent={schema}
            path={["properties", "login"]}
            schema={{ ...login, examples: [t("add.auto")] }}
            locked={false}
          />
        )}
        <Labelled label={t("add.f.password")}>
          {(id) => (
            <PasswordInput
              id={id}
              value={password}
              onChange={(v) => editUnit(unit, ["properties", "password"], v || undefined)}
            />
          )}
        </Labelled>
        <ReadOnly label="MAC" value={string(mac) || "—"} />
      </div>
      <p className="sub">{t("ips.replaceNote")}</p>
      {replace && can("runUnitAction") && (
        <Button small onClick={() => setReplacing(replace)}>
          {t("ips.replace")}
        </Button>
      )}
      {replacing && <ReplaceDialog unit={unit} action={replacing} onClose={() => setReplacing(null)} />}
    </>
  );
}

const REPLACED = ["ip", "port", "vendor", "model"];
/** Другое устройство на том же месте: команда идёт сразу, не через план. */
function ReplaceDialog({ unit, action, onClose }: { unit: Unit; action: ActionDescriptor; onClose: () => void }) {
  const t = useT();
  const run = useRunAction(unit);
  const start = Object.fromEntries(
    REPLACED.flatMap((name) => (name in unit.properties ? [[name, unit.properties[name]]] : [])),
  );
  return (
    <CommandDialog unit={unit} action={action} run={run} start={start} onClose={onClose}>
      <p className="sub">
        {t("ips.replaceNote")} {t("ips.replaceNow")}
      </p>
    </CommandDialog>
  );
}
