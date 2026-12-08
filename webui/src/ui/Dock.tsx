import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { Icon } from "./Icon";

// Один столбик на всю консоль: строки разных мастеров не ложатся друг на друга
function docks() {
  const there = document.querySelector(".wz-docks");
  if (there) return there;
  const column = document.createElement("div");
  column.className = "wz-docks";
  document.body.append(column);
  return column;
}

interface Props {
  title: string;
  note: ReactNode;
  resume: string;
  drop: string;
  /** Только что свернули: строка моргает */
  flash?: boolean;
  onFlashed?: () => void;
  onResume: () => void;
  onDrop: () => void;
}
/** Незаконченный мастер: строка внизу экрана. */
export function Dock({ title, note, resume, drop, flash = false, onFlashed, onResume, onDrop }: Props) {
  return createPortal(
    <div className={flash ? "dc-dock wz-dock-flash" : "dc-dock"} role="status" onAnimationEnd={onFlashed}>
      <span className="dc-dock-t">
        <b>{title}</b>
        <small>{note}</small>
      </span>
      <Button small primary onClick={onResume}>
        {resume}
      </Button>
      <Button small className="btn-icon" title={drop} aria-label={drop} onClick={onDrop}>
        <Icon name="x" />
      </Button>
    </div>,
    docks(),
  );
}
