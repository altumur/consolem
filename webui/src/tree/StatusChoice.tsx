import { useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import type { TreeNode } from "../core/api/gen/contract.schemas";
import { useDomainChoice } from "../core/domain/domain";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import type { SliceId } from "../core/kinds/system";
import { ButtonChevron } from "../ui/Chevron";
import { Icon } from "../ui/Icon";
import { Menu } from "../ui/Menu";
import { ChoiceCount } from "./ChoiceCount";
import { setStatus, STATUSES, useTreeFilter, type Status } from "./filter";
import { nodeStatus, type Fault } from "./nodeStatus";
import { readNodes } from "./readNodes";

const FAULTS = { auth: "lock", conn: "unplug", drv: "cpu" } as const;
const REASONS = (Object.keys(FAULTS) as Fault[]).map((f): Status => `nosignal:${f}`);
const CHOICES: readonly (Status | null)[] = [
  null,
  ...STATUSES.flatMap((s): Status[] => (s === "nosignal" ? [s, ...REASONS] : [s])),
];
const faultOf = (s: Status | null) => (s ? FAULT.exec(s)?.[1] : undefined) as Fault | undefined;
const FAULT = /:(auth|conn|drv)$/;

function fits(node: TreeNode, status: Status): boolean {
  const { off, mark, lost } = nodeStatus(node);
  const state = mark === "license" ? mark : off ? "off" : mark || lost ? "nosignal" : "run";
  const fault = faultOf(status);
  return fault ? state === "nosignal" && mark === fault : state === status;
}

/** Сузить дерево по состоянию объектов. Число с «+» — прочитаны не все. */
export function StatusChoice({ slice, full }: { slice: SliceId; full: boolean }) {
  const t = useT();
  const { formatNumber } = useIntl();
  const client = useQueryClient();
  const system = useSystem();
  const domainId = useDomainChoice();
  const status = useTreeFilter((s) => s.status);
  const label = (s: Status | null) => {
    const fault = faultOf(s);
    return t(fault ? `tree.reason.${fault}` : s ? `tree.status.${s as (typeof STATUSES)[number]}` : "tree.status.all");
  };
  const dot = (s: Status | null) => <span className={`st-dot st-${s ?? "all"}`} aria-hidden="true" />;
  const items = () => {
    const nodes = readNodes(client, system, slice).filter((n) => domainId === null || n.unit?.domainId === domainId);
    return CHOICES.map((s) => {
      const n = s ? nodes.filter((x) => fits(x, s)).length : nodes.length;
      const fault = faultOf(s);
      return {
        id: s ?? "all",
        checked: s === status,
        className: fault ? "mi mi-sub" : "mi",
        label: (
          <>
            {fault ? (
              <span className={`n-err e-${fault}`} aria-hidden="true">
                <Icon name={FAULTS[fault]} size={12} />
              </span>
            ) : (
              dot(s)
            )}
            <span>{label(s)}</span>
            <ChoiceCount n={full ? formatNumber(n) : n ? `${formatNumber(n)}+` : ""} on={s === status} />
          </>
        ),
        onPick: () => {
          setStatus(s);
        },
      };
    });
  };
  return (
    <Menu
      choice="filtPop"
      button={
        <button type="button" id="filtBtn" className={status ? "ph-choice ph-status on" : "ph-choice ph-status"}>
          {dot(status?.startsWith("nosignal") ? "nosignal" : status)}
          <span className="ph-status-label">{label(status)}</span>
          <span className="ph-chevron" aria-hidden="true">
            <ButtonChevron />
          </span>
        </button>
      }
      items={items}
    />
  );
}
