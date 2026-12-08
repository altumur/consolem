import { useQueryClient } from "@tanstack/react-query";
import { useProblemText } from "../../core/i18n/useProblemText";
import { nav } from "../../core/nav/nav";
import { toast } from "../../ui/toasts";
import { startDraft } from "./draft";
import { newOrder, type OrderStart } from "./order";
import { REFERENCE } from "./useOrder";

/** Открыть раздел «Экспорт» с заказом: камеры, отрезок, формат. */
export function useOpenOrder() {
  const client = useQueryClient();
  const problemText = useProblemText();
  return async (start: OrderStart) => {
    try {
      const reference = await client.query({ ...REFERENCE, staleTime: Infinity });
      startDraft(newOrder(start, reference, Date.now()));
    } catch (e) {
      toast(problemText(e));
      return;
    }
    nav.getState().go({ app: "exp" }, { link: true });
  };
}
