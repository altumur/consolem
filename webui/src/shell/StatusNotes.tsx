import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { pagePlace } from "../core/nav/rulesPage";
import { useQueue } from "../core/ops/queue";
import { rulesQuery } from "../core/rules";
import { unitNode } from "../core/units/queries";
import { nodeStatus, type Fault } from "../tree/nodeStatus";
import { Icon } from "../ui/Icon";

const FAULT_ICONS = { auth: "lock", conn: "unplug", drv: "cpu" } as const;

/** Над карточкой: что с объектом сейчас и что с этим делать. */
export function StatusNotes({ unit, tab }: { unit: Unit; tab: string }) {
  const t = useT();
  const system = useSystem();
  const go = useNav((s) => s.go);
  const place = useNav((s) => s.place);
  const busy = useQueue(
    ({ job }) => job?.operation.state !== "done" && job?.operation.items.some((i) => i.targetId === unit.uid) === true,
  );
  const { faultText, disabledByRuleId } = unit.status?.observed ?? {};
  const node = { ...unitNode(unit), implements: system.kinds.get(unit.kind)?.implements ?? [] };
  const { mark } = nodeStatus(node);
  const isCamera = isOf(system, unit.kind, "vms.camera/1");
  const { data: rules } = useQuery({
    ...rulesQuery,
    enabled: typeof disabledByRuleId === "string" && system.can("listRules"),
  });
  const offRule = rules?.find((r) => r.id === disabledByRuleId);
  const hasApp = (id: string) => system.apps.some((a) => a.id === id);
  return (
    <>
      {typeof faultText === "string" && faultText && (
        <div className="nt" role="status">
          {faultText}
        </div>
      )}
      {busy && (
        <div className="nt" role="status">
          {t("note.busy")}
        </div>
      )}
      {mark && mark !== "license" && (
        <FaultNote fault={mark}>
          {mark === "auth" && tab !== "gen" && (
            <button
              type="button"
              className="lk lk-act"
              onClick={() => go({ ...place, app: "hw", node: unit.uid, tab: "gen" })}
            >
              {t("note.toConnection")}
            </button>
          )}
        </FaultNote>
      )}
      {isCamera && mark === "license" && (
        <div className="nt err" role="status">
          {t("note.license")}{" "}
          {hasApp("sys") && (
            <button type="button" className="lk lk-act" onClick={() => go({ app: "sys" })}>
              {t("note.toLicenses")}
            </button>
          )}
        </div>
      )}
      {isCamera && typeof disabledByRuleId === "string" && (
        <div className="nt" role="status">
          {offRule ? t("note.byRuleNamed", { name: offRule.name }) : t("note.byRule")}{" "}
          {hasApp("rules") && (
            <button
              type="button"
              className="lk lk-act"
              onClick={() => go(pagePlace({ type: "rule", id: disabledByRuleId }))}
            >
              {t("note.toRule")}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function FaultNote({ fault, children }: { fault: Fault; children: ReactNode }) {
  const t = useT();
  return (
    <div className="nt err dev-err-nt" role="status">
      <span className={`n-err e-${fault}`}>
        <Icon name={FAULT_ICONS[fault]} size={12} />
      </span>
      <span>
        <b>{t(`note.fault.${fault}`)}</b> {t(`note.fix.${fault}`)} {children}
      </span>
    </div>
  );
}
