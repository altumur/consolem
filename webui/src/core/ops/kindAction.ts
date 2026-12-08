import { runKindAction } from "../api/gen/contract";
import type { KindActionResult, Operation } from "../api/gen/contract.schemas";
import { ApiError } from "../api/problem";
import { untilDone } from "./queue";

/** Команда вида. Долгая отвечает операцией из одного шага: ждём её конца. */
export async function runKind(...args: Parameters<typeof runKindAction>): Promise<KindActionResult> {
  return resultOf(await runKindAction(...args), untilDone);
}

export async function resultOf(
  answer: KindActionResult | Operation,
  wait: (operation: Operation) => Promise<Operation>,
): Promise<KindActionResult> {
  if ("result" in answer) return answer;
  const item = (await wait(answer)).items[0];
  if (item?.state === "ok") return { result: item.result ?? {} };
  const { code, params } = item ?? {};
  const field = params?.["field"];
  throw new ApiError(
    0,
    code ? { code, message: code, ...(params && { params }), ...(typeof field === "string" && { field }) } : null,
  );
}
