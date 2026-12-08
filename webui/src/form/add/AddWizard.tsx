import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { WizardWindow } from "../../ui/WizardWindow";
import { RefField, useNames } from "../RefField";
import { FileTab } from "./FileTab";
import { FoundTab } from "./FoundTab";
import { ManualTab } from "./ManualTab";
import { PlanStep } from "./PlanStep";
import { closeAdd, dropAdd, editAdd, planSize, useAdd, type TabId } from "./store";
import { SystemTab } from "./SystemTab";
import { useFacts, type Facts } from "./useFacts";
import { usePlan } from "./usePlan";

/** Мастер «Добавить устройства»: что добавить и план. */
export function AddWizard() {
  const open = useAdd((s) => s.open);
  return open && <Window />;
}

function Window() {
  const t = useT();
  const step = useAdd((s) => s.step);
  const size = useAdd(planSize);
  const added = useAdd((s) => s.added.length);
  const folder = useAdd((s) => s.folder);
  const domainId = useAdd((s) => s.domainId);
  const folderName = useNames(folder ? [folder] : []).get(folder);
  const facts = useFacts(domainId);
  const plan = usePlan();
  const [dropping, setDropping] = useState(false);
  const cancel = () => {
    if (size) setDropping(true);
    else dropAdd();
  };
  return (
    <>
      <WizardWindow
        title={folderName ? t("add.titleFolder", { name: folderName }) : t("add.title")}
        steps={[
          { id: "what", label: t("add.step.what"), reach: true },
          { id: "plan", label: t("add.step.plan"), reach: size > 0 || added > 0 },
        ]}
        current={step}
        onStep={(id) => editAdd({ step: id === "plan" ? "plan" : "what" })}
        note=""
        className="dc-w-zones device-wizard"
        closeLabel={t("add.close")}
        onClose={closeAdd}
        foot={
          step === "what" ? (
            <>
              <Button onClick={cancel}>{t("common.cancel")}</Button>
              <span className="tfoot-gap" />
              <span className="dc-sum">{size ? t("add.inPlan", { n: size }) : t("add.hint")}</span>
              <Button primary disabled={!size} onClick={() => editAdd({ step: "plan" })}>
                {t("add.next")}
              </Button>
            </>
          ) : (
            <>
              <Button onClick={cancel}>{t(size ? "common.cancel" : "common.close")}</Button>
              <span className="tfoot-gap" />
              <span className="dc-sum">{plan.note}</span>
              <Button onClick={() => editAdd({ step: "what" })}>{t("add.back")}</Button>
              {plan.actions}
            </>
          )
        }
      >
        {step === "what" ? <What facts={facts} /> : <PlanStep facts={facts} issues={plan.issues} busy={plan.busy} />}
      </WizardWindow>
      {plan.question}
      {dropping && (
        <Confirm
          title={t("add.drop")}
          action={t("add.dropAction")}
          danger
          onConfirm={dropAdd}
          onClose={() => setDropping(false)}
        >
          {t("add.dropAbout", { n: size })}
        </Confirm>
      )}
    </>
  );
}

const TAB: Record<TabId, MessageKey> = {
  net: "add.tab.net",
  hand: "add.tab.hand",
  file: "add.tab.file",
  system: "add.tab.system",
};

function What({ facts }: { facts: Facts }) {
  const t = useT();
  const { can, kinds } = useSystem();
  const picked = useAdd((s) => s.tab);
  const folder = useAdd((s) => s.folder);
  const tabs: TabId[] = [
    ...(can("startDiscovery") && hasProfile(kinds, "vms.discovery/1") ? (["net"] as const) : []),
    "hand",
    "file",
    ...(folder && can("createOperation") ? (["system"] as const) : []),
  ];
  const tab = tabs.includes(picked) ? picked : (tabs[0] ?? "hand");
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
      <FolderBar domainId={facts.domainId} />
      {tab !== "net" && tab !== "system" && <ServerBar facts={facts} />}
      <div className="plan-split">
        <div className="plan-left">
          <div className="plan-tabs" role="tablist">
            {tabs.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                className={id === tab ? "plan-tab on" : "plan-tab"}
                aria-selected={id === tab}
                onClick={() => editAdd({ tab: id })}
              >
                {t(TAB[id])}
              </button>
            ))}
          </div>
          {tab === "net" && <FoundTab facts={facts} />}
          {tab === "hand" && <ManualTab facts={facts} />}
          {tab === "file" && <FileTab facts={facts} />}
          {tab === "system" && <SystemTab domainId={facts.domainId} folder={folder} />}
        </div>
      </div>
    </div>
  );
}

const FOLDERS = { "x-ref": { implements: ["core.folder/1"], scope: "domain" } };
function FolderBar({ domainId }: { domainId: string }) {
  const t = useT();
  const { kinds } = useSystem();
  const folder = useAdd((s) => s.folder);
  if (!hasProfile(kinds, "core.folder/1")) return null;
  return (
    <div className="plan-srv plan-fld">
      <label htmlFor="add-folder">{t("add.folder")}</label>
      <span className="plan-fld-c">
        <RefField
          id="add-folder"
          schema={FOLDERS}
          value={folder ? [folder] : []}
          multiple={false}
          bad={false}
          empty={t("add.noFolder")}
          self={{ uid: "", domainId }}
          onChange={([uid = ""]) => editAdd({ folder: uid })}
        />
      </span>
      {!folder && <span className="sub">{t("add.folderHint")}</span>}
    </div>
  );
}

function ServerBar({ facts }: { facts: Facts }) {
  const t = useT();
  const server = useAdd((s) => s.server);
  if (!facts.servers.length) return <div className="plan-srv sub">{t("add.noServers")}</div>;
  return (
    <div className="plan-srv">
      <label htmlFor="add-server">{t("add.server")}</label>
      <select
        id="add-server"
        value={server || facts.firstServer}
        onChange={(e) => {
          editAdd({ server: e.target.value });
        }}
      >
        {facts.servers.map((s) => (
          <option key={s.uid} value={s.uid} disabled={facts.offline.has(s.uid)}>
            {facts.offline.has(s.uid) ? t("add.serverOff", { name: s.name }) : s.name}
          </option>
        ))}
      </select>
      <span className="sub">{t("add.serverHint")}</span>
    </div>
  );
}
