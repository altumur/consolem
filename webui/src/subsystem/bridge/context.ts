import { BRIDGE_OPS } from "../../core/api/gen/bridgeOps";
import type { useT } from "../../core/i18n/I18n";
import type { useText } from "../../core/i18n/useText";
import type { System } from "../../core/kinds/system";
import type { Owner } from "../messages";
import type { Asking } from "./asking";

/** Что мост знает о своей рамке. */
export interface BridgeContext {
  owner: Owner;
  readOnly: boolean;
  system: () => System;
  t: ReturnType<typeof useT>;
  text: ReturnType<typeof useText>;
  asking: Asking;
  /** На вкладке нет места страницы: она только читает */
  hidden: () => boolean;
  closed: () => boolean;
}

export const JOURNAL = new Set(["listJournal", "listJournalFacets"]);

/** Операция открыта мосту: разметка x-bridge и объявление системы. Шаг черновика записывает createOperation. */
export function openOp({ system }: BridgeContext, name: string) {
  const op = BRIDGE_OPS.get(name);
  const { can } = system();
  return op && can(name) && (op.level !== "draft" || can("createOperation")) ? op : null;
}

/** init.host.bridge.ops */
export function opsFor(ctx: BridgeContext): Record<string, string> {
  const section = ctx.owner.section !== null;
  return Object.fromEntries(
    [...BRIDGE_OPS]
      .filter(([name]) => openOp(ctx, name) && !(section && JOURNAL.has(name)))
      .filter(([, { level }]) => level !== "draft" || !(section || ctx.readOnly))
      .map(([name, { level }]) => [name, level]),
  );
}

export const kindLabel = ({ system, text }: BridgeContext, kind: string) =>
  text(system().kinds.get(kind)?.label) || kind;
