import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { ExportDialog } from "../form/export/ExportDialog";
import { fromRequest } from "../form/export/order";
import { useReference } from "../form/export/useOrder";
import type { Plan } from "./chat";
import { assist } from "./store";

/** План выгрузки: окно с готовым заказом. Пароль и супервизора вводит человек. */
export function OrderDialog({ plan: { order } }: { plan: Plan }) {
  const t = useT();
  const [now] = useState(Date.now);
  const { data: reference } = useReference();
  if (!order || !reference) return null;
  const request = { ...order, idempotencyKey: "" };
  return (
    <ExportDialog
      start={fromRequest(request, t("asst.title"), reference, now)}
      onClose={() => assist.setState({ order: null })}
    />
  );
}
