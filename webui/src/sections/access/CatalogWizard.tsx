import { useT } from "../../core/i18n/I18n";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { portOf } from "./CatalogPage";
import { nameProblem } from "./checks";
import { SwitchLine, TextField } from "./Controls";
import { addCatalog } from "./edits";
import type { Catalog } from "./model";
import { useGo } from "./useGo";
import { useKept, Wizard } from "./Wizard";
import { useAccessReference } from "./useWords";

const EMPTY = { step: 0, name: "", host: "", port: "636", ssl: true, bindDn: "", baseDn: "" };

export function CatalogWizard({ onClose }: { onClose: () => void }) {
  const t = useT();
  const go = useGo();
  const { state, change } = useAccess();
  const { syncTimezones } = useAccessReference();
  const form = useKept("catalog", EMPTY);
  const { step, ssl, ...text } = form.value;
  const problem = nameProblem(state.catalogs, text.name);
  const why = problem === "access.nameTaken" ? t("access.catalogTaken") : problem && t(problem);
  const empty = (...values: string[]) => (values.every((v) => v.trim()) ? null : t("access.fillAll"));
  const field = (key: keyof typeof text, label: string) => (
    <div className="acc-wz-f">
      <TextField label={label} value={text[key]} onChange={(v) => form.put({ [key]: v })} />
    </div>
  );
  const close = () => {
    form.drop();
    onClose();
  };
  const done = () => {
    const catalog: Catalog = {
      id: crypto.randomUUID(),
      name: text.name.trim(),
      host: text.host.trim(),
      port: portOf(text.port),
      ssl,
      bindDn: text.bindDn.trim(),
      hasPassword: false,
      baseDn: text.baseDn.trim(),
      filter: "(objectClass=user)",
      loginAttr: "sAMAccountName",
      nameAttr: "displayName",
      importOthers: false,
      schedule: { every: "day", at: "03:00", days: [1, 2, 3, 4, 5, 6, 7], tz: syncTimezones[0] ?? "UTC" },
      status: "never",
      lastSyncAt: null,
      nextSyncAt: null,
      durationSec: 0,
      message: "",
      entries: [],
    };
    if (!change(addCatalog(catalog))) return;
    close();
    toast(t("access.catalogAdded", { name: catalog.name }));
    go(`cat:${catalog.id}`, "groups");
  };
  const summary: [string, string][] = [
    [t("access.title"), text.name],
    [t("access.server"), `${text.host}:${portOf(text.port)}${ssl ? " · SSL" : ""}`],
    [t("access.bindDn"), text.bindDn],
    ["Base DN", text.baseDn],
  ];
  return (
    <Wizard
      title={t("access.addCatalog")}
      at={step}
      onStep={(to) => form.put({ step: to })}
      action={t("access.toDraft")}
      dirty={form.dirty}
      onDone={done}
      onCancel={close}
      onClose={onClose}
      steps={[
        {
          id: "connection",
          label: t("access.catalogTab.connection"),
          why: why ?? empty(text.host),
          body: (
            <>
              {field("name", t("access.title"))}
              {field("host", t("access.server"))}
              {field("port", t("access.port"))}
              <SwitchLine on={ssl} label="SSL" onChange={(on) => form.put({ ssl: on })} />
            </>
          ),
        },
        {
          id: "read",
          label: t("access.catalogRead"),
          why: empty(text.bindDn, text.baseDn),
          body: (
            <>
              {field("bindDn", t("access.bindDn"))}
              {field("baseDn", "Base DN")}
            </>
          ),
        },
        {
          id: "end",
          label: t("access.review"),
          body: (
            <>
              <p className="acc-hint">{t("access.catalogLater")}</p>
              <dl className="wz-kv">
                {summary.map(([label, value]) => (
                  <div key={label} style={{ display: "contents" }}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </>
          ),
        },
      ]}
    />
  );
}
