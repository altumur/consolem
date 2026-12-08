import type { ReactNode } from "react";

/** Плитка с числом; с переходом — кнопка. */
export function Tile({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  const body = (
    <>
      <span>{label}</span>
      <b>{children}</b>
    </>
  );
  if (!onClick) return <div className="mc">{body}</div>;
  return (
    <button type="button" className="mc" onClick={onClick}>
      {body}
    </button>
  );
}
