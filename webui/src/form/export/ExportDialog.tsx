import { useState } from "react";
import type { Export, ExportReference } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { Dialog } from "../../ui/Dialog";
import { toast } from "../../ui/toasts";
import { newOrder, type OrderStart } from "./order";
import { OrderBody, OrderFoot, OrderTabs } from "./OrderForm";
import { useOrder, useOrderReference } from "./useOrder";

interface Props {
  /** Камеры, отрезок, формат — с чего начать */
  start: OrderStart;
  onClose: () => void;
}
/** Окно «Экспорт…»: его открывает карточка камеры. Показывать под can("createExport"). */
export function ExportDialog(props: Props) {
  const reference = useOrderReference();
  return reference ? <Loaded {...props} reference={reference} /> : null;
}

function Loaded({ start, reference, onClose }: Props & { reference: ExportReference }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const [order, setOrder] = useState(() => newOrder(start, reference, Date.now()));
  const onDone = (job: Export) => {
    onClose();
    toast(t("exp.started"), {
      label: t("exp.show"),
      run: () => {
        go({ app: "exp", job: job.id }, { link: true });
      },
    });
  };
  const ordering = useOrder({ order, reference, onChange: setOrder, onDone });
  return (
    <Dialog
      wide
      title={
        <>
          {t("rail.export")}
          {order.origin && <div className="sub">{order.origin}</div>}
        </>
      }
      onClose={onClose}
      foot={<OrderFoot ordering={ordering} onCancel={onClose} />}
    >
      <OrderTabs ordering={ordering} />
      <div style={{ paddingBlockStart: 12 }}>
        <OrderBody ordering={ordering} onLeave={onClose} />
      </div>
    </Dialog>
  );
}
