import type { Operation } from "../../core/api/gen/contract.schemas";

/**
 * Кнопки — у исходной правки: её откат и повтор — строки истории без кнопок. Отменяют или повторяют при этом
 * последнее звено цепочки.
 */
export function actionsOf(op: Operation, all: readonly Operation[]): { undo?: Operation; redo?: Operation } {
  if (op.revertOf !== null || all.some((o) => o.id === op.redoOf)) return {};
  const chain = [op];
  for (const link of chain) chain.push(...all.filter((o) => o.redoOf === link.id));
  const undo = chain.find((o) => o.revertible);
  const redo = chain.find((o) => o.redoable);
  return { ...(undo && { undo }), ...(redo && { redo }) };
}
