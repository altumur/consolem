import type { ReactNode } from "react";

export interface Tile {
  id: string;
  label: string;
  value: ReactNode;
  /** Значение словами: мельче числа */
  words?: boolean;
  warn?: boolean | undefined;
  title?: string | undefined;
  onOpen?: (() => void) | undefined;
}
/** Плитки «подпись — значение»; с onOpen плитка открывает своё место. */
export function Tiles({ items }: { items: readonly Tile[] }) {
  return (
    <div className="mx">
      {items.map(({ id, label, value, words, warn, title, onOpen }) => {
        const body = (
          <>
            <span>{label}</span>
            <b style={words ? { fontSize: 14 } : undefined}>{value}</b>
          </>
        );
        const cls = warn ? "mc mc-warn" : "mc";
        return onOpen ? (
          <button key={id} type="button" className={cls} title={title} onClick={onOpen}>
            {body}
          </button>
        ) : (
          <div key={id} className={cls} title={title}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
