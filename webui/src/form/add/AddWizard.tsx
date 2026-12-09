import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { hasProfile } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { Dock } from "../../ui/Dock";
import { toast } from "../../ui/toasts";
import { WizWindow } from "../../ui/WizWindow";
import { useNames } from "../RefField";
import { FolderCombo } from "./DeviceField";
import { FileTab } from "./FileTab";
import { FoundTab } from "./FoundTab";
import { ManualTab } from "./ManualTab";
import { PlanStep } from "./PlanStep";
import { clearPlan, closeAdd, editAdd, openPlan, planSize, useAdd, type TabId } from "./store";
import { SystemTab } from "./SystemTab";
import { useFacts, type Facts } from "./useFacts";
import { usePlan } from "./usePlan";

/** Мастер «Добавить устройства»: что добавить и план. Закрыли с планом — строка внизу экрана. */
export function AddWizard() {
  const t = useT();
  const open = useAdd((s) => s.open);
  const size = useAdd(planSize);
  const flash = useAdd((s) => s.flash);
  const [dropping, setDropping] = useState(false);
  const drop = () => {
    const restore = clearPlan();
    closeAdd();
    toast(t("add.cleared", { n: size }), { label: t("add.restore"), run: restore });
  };
  const cancel = () => {
    if (size) setDropping(true);
    else closeAdd();
  };
  return (
    <>
      {open && <Window onCancel={cancel} />}
      {!open && size > 0 && (
        <Dock
          title={t("add.dock")}
          note={t("add.dockNote", {
            step: t("det.wz.dockStep", { n: 2, total: 2, step: t("add.step.plan") }),
            n: size,
          })}
          resume={t("det.wz.continue")}
          drop={t("det.wz.dropAction")}
          flash={flash}
          onFlashed={() => editAdd({ flash: false })}
          onResume={openPlan}
          onDrop={() => setDropping(true)}
        />
      )}
      {dropping && (
        <Confirm
          title={t("add.drop")}
          action={t("det.wz.dropAction")}
          cancel={t("add.stay")}
          onConfirm={drop}
          onClose={() => setDropping(false)}
        >
          {t("add.dropAbout")}
        </Confirm>
      )}
    </>
  );
}

function Window({ onCancel }: { onCancel: () => void }) {
  const t = useT();
  const step = useAdd((s) => s.step);
  const size = useAdd(planSize);
  const added = useAdd((s) => s.added.length);
  const folder = useAdd((s) => s.folder);
  const domainId = useAdd((s) => s.domainId);
  const folderName = useNames(folder ? [folder] : []).get(folder);
  const facts = useFacts(domainId);
  const plan = usePlan();
  const onPlan = step === "plan";
  const note =
    (onPlan && plan.note) ||
    (size ? t("add.inPlan", { n: size }) : t(added ? "add.addedCount" : "add.hint", { n: added }));
  return (
    <>
      <WizWindow
        title={folder && folderName ? t("add.titleFolder", { name: folderName }) : t("add.title")}
        steps={[
          { id: "what", label: t("add.step.what"), reach: true },
          { id: "plan", label: t("add.step.plan"), reach: size > 0 || added > 0 },
        ]}
        current={step}
        onStep={(id) => editAdd({ step: id === "plan" ? "plan" : "what" })}
        className={onPlan ? "device-wizard wz-xl" : "device-wizard wz-xxl wz-tall"}
        closeLabel={t("det.wz.close")}
        onClose={() => {
          closeAdd();
          editAdd({ flash: true });
        }}
        foot={
          <>
            <Button
              onClick={() => {
                if (plan.busy) toast(t("add.busyWait"));
                else onCancel();
              }}
            >
              {t("common.cancel")}
            </Button>
            <span className="tfoot-gap" />
            <div id="wizFoot">{note}</div>
            {onPlan ? (
              <>
                <Button onClick={() => editAdd({ step: "what" })}>{t("add.back")}</Button>
                <span id="wizFootR">
                  <span className="wz-plan-ft">{plan.actions}</span>
                </span>
              </>
            ) : (
              <Button primary disabled={!size && !added} onClick={() => editAdd({ step: "plan" })}>
                {t("add.next")}
              </Button>
            )}
          </>
        }
      >
        {onPlan ? <PlanStep facts={facts} issues={plan.issues} busy={plan.busy} /> : <What facts={facts} />}
      </WizWindow>
      {plan.question}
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
    <>
      <FolderBar facts={facts} />
      {tab !== "net" && <ServerBar facts={facts} />}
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
          {tab !== "system" && <NoArchives />}
          {tab === "net" && <FoundTab facts={facts} />}
          {tab === "hand" && <ManualTab facts={facts} />}
          {tab === "file" && <FileTab facts={facts} />}
          {tab === "system" && <SystemTab key={folder} facts={facts} folder={folder} />}
        </div>
      </div>
    </>
  );
}

/** В системе нет хранилищ: камерам некуда писать. */
function NoArchives() {
  const t = useT();
  const { kinds } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const known = hasProfile(kinds, "vms.archive/1");
  const archives = useQuery({ ...unitsQuery({ implements: "vms.archive/1" }), enabled: known }).data;
  if (archives?.length !== 0) return null;
  return (
    <div className="archive-warning">
      <span>{t("add.noArchives")}</span>
      <button
        type="button"
        className="lk lk-act"
        onClick={() => {
          closeAdd();
          go({ ...place, app: "hw", slice: "arch" });
        }}
      >
        {t("add.toArchives")}
      </button>
    </div>
  );
}

function FolderBar({ facts }: { facts: Facts }) {
  const t = useT();
  const { kinds } = useSystem();
  const folder = useAdd((s) => s.folder);
  if (!hasProfile(kinds, "core.folder/1")) return null;
  return (
    <div className="plan-srv plan-fld">
      <label htmlFor="add-folder">{t("add.folder")}</label>
      <span className="plan-fld-c">
        <FolderCombo
          id="add-folder"
          className="dev-inline-input"
          facts={facts}
          empty={t("add.noFolder")}
          value={folder}
          onChange={(uid) => editAdd({ folder: uid })}
        />
      </span>
      <span className="sub">{t(folder ? "add.folderAbout" : "add.folderHint")}</span>
    </div>
  );
}

function ServerBar({ facts }: { facts: Facts }) {
  const t = useT();
  const server = useAdd((s) => s.server);
  const [first, ...rest] = facts.servers;
  const nameOf = (s: Unit) => (facts.offline.has(s.uid) ? t("add.serverOff", { name: s.name }) : s.name);
  return (
    <div className="plan-srv">
      <label htmlFor="add-server">{t("add.server")}</label>
      {!first ? (
        <span className="sub">{t("add.noServers")}</span>
      ) : !rest.length ? (
        <span className="plan-srv-one">{nameOf(first)}</span>
      ) : (
        <select
          id="add-server"
          value={server || facts.firstServer}
          onChange={(e) => editAdd({ server: e.target.value })}
        >
          {facts.servers.map((s) => (
            <option key={s.uid} value={s.uid} disabled={facts.offline.has(s.uid)}>
              {nameOf(s)}
            </option>
          ))}
        </select>
      )}
      <span className="sub">{t("add.serverHint")}</span>
    </div>
  );
}
