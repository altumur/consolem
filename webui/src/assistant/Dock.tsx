import { useEffect, useState, type KeyboardEvent } from "react";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { DockHead } from "./DockHead";
import { ChatFoot } from "./ChatFoot";
import { History } from "./History";
import { useAttach } from "./useAttach";
import { OrderDialog } from "./OrderDialog";
import { PlanWatch } from "./PlanWatch";
import { RuleParts, type RulePartsValue } from "./ruleParts";
import { assist, closeDock, currentChat, dockPlace, useAssist } from "./store";
import { Thread } from "./Thread";
import { useDockSize } from "./useDockSize";
import { WidthGrip } from "./WidthGrip";

interface Props {
  /** Правило и расписание словами: раздел «Автоматизация» */
  rules: RulePartsValue;
  /** Открыть план черновика */
  onPlan: () => void;
}
/** Панель ассистента. Закрытая она только спрятана: разговор и ход живут. */
export function Dock({ rules, onPlan }: Props) {
  const { feature } = useSystem();
  const open = useAssist((s) => s.open);
  const order = useAssist((s) => s.order);
  return (
    <RuleParts value={rules}>
      {feature("assist") && open && <OpenDock onPlan={onPlan} />}
      <PlanWatch />
      {order && <OrderDialog key={order.id} plan={order} />}
    </RuleParts>
  );
}

// Мимо панели — не её кнопка, не поиск (из него начинают разговор) и не верхний слой
const NOT_OUTSIDE =
  ".asst-dock, #hdAsst, .gojump, #tst, .confirm, .mask, [role=menu], [role=dialog], [role=alertdialog], [role=listbox]";

function OpenDock({ onPlan }: Pick<Props, "onPlan">) {
  const t = useT();
  const chat = useAssist(currentChat);
  const history = useAssist((s) => s.history);
  const place = useAssist(dockPlace);
  const auto = useAssist((s) => s.position === "auto");
  const [dropping, setDropping] = useState(false);
  const attach = useAttach(chat);
  useDockSize();
  // «Авто» — панель на время: щелчок мимо прячет её
  useEffect(() => {
    if (!auto) return;
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.isConnected && !e.target.closest(NOT_OUTSIDE)) closeDock();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [auto]);
  if (!chat) return null;
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (history) assist.setState({ history: false });
    else closeDock();
  };
  const canDrop = attach !== null && !history;
  return (
    <aside
      className={dropping ? "asst-dock asst-drop" : "asst-dock"}
      id="asstDock"
      aria-label={t("asst.title")}
      data-variant={place}
      onKeyDown={onKey}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDropping(canDrop);
      }}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setDropping(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDropping(false);
        if (canDrop) attach([...e.dataTransfer.files]);
      }}
    >
      <WidthGrip />
      <DockHead chat={chat} />
      {history ? (
        <History current={chat} />
      ) : (
        <>
          <Thread key={`${chat.id} thread`} chat={chat} />
          <ChatFoot key={`${chat.id} foot`} chat={chat} onAttach={attach} onPlan={onPlan} />
        </>
      )}
    </aside>
  );
}
