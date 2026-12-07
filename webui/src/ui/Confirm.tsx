import { useState, type ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

interface Props {
  title: ReactNode;
  /** Название действия на кнопке */
  action: string;
  danger?: boolean;
  /** Сколько объектов удалят: число надо ввести */
  count?: number;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}
/** Вопрос перед действием. */
export function Confirm({ title, action, danger = false, count, onConfirm, onClose, children }: Props) {
  const t = useT();
  const [typed, setTyped] = useState("");
  const ready = count === undefined || typed.trim() === String(count);
  const go = () => {
    if (!ready) return;
    onClose();
    onConfirm();
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button primary={!danger} danger={danger} disabled={!ready} onClick={go}>
            {action}
          </Button>
        </>
      }
    >
      {children}
      {count !== undefined && (
        <label style={{ display: "block", marginBlockStart: 12 }}>
          {t("ui.typeCount", { n: count })}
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
