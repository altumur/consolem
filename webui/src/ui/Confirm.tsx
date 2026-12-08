import { useRef, useState, type ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

interface Props {
  /** Кто спрашивает, если не консоль. Тогда фокус — на «Отмена»: набранное до окна не подтвердит действие */
  asker?: string;
  title: ReactNode;
  /** Название действия на кнопке */
  action: string;
  danger?: boolean;
  /** Сколько объектов удалят: число надо ввести */
  count?: number;
  /** Подпись поля, если число не объектов */
  countText?: string;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}
/** Вопрос перед действием. */
export function Confirm({
  asker,
  title,
  action,
  danger = false,
  count,
  countText,
  onConfirm,
  onClose,
  children,
}: Props) {
  const t = useT();
  const [typed, setTyped] = useState("");
  const cancel = useRef<HTMLButtonElement>(null);
  const ready = count === undefined || typed.trim() === String(count);
  const go = () => {
    if (!ready) return;
    onClose();
    onConfirm();
  };
  return (
    <Dialog
      title={
        <>
          {asker !== undefined && <div className="sub">{asker}</div>}
          {title}
        </>
      }
      {...(asker !== undefined && { focus: cancel })}
      onClose={onClose}
      foot={
        <>
          <Button ref={cancel} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button primary={!danger} danger={danger} disabled={!ready} onClick={go}>
            {action}
          </Button>
        </>
      }
    >
      {children}
      {count !== undefined && (
        <label style={{ display: "block", marginBlockStart: 12 }}>
          {countText ?? t("ui.typeCount", { n: count })}
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") go();
            }}
          />
        </label>
      )}
    </Dialog>
  );
}
