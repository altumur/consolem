import type { ReactNode } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";

/** Ячейка с именем: с клавиатуры объект открывает она, мышью — вся строка. */
export function LinkCell({ unit, id, children }: { unit: Unit; id?: string; children?: ReactNode }) {
  const go = useNav((s) => s.go);
  return (
    <td className="ips-nm" title={unit.name}>
      <span
        id={id}
        role="link"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter") go({ app: "hw", node: unit.uid, tab: "gen" }, { link: true });
        }}
      >
        {unit.name}
      </span>
      {children}
    </td>
  );
}

/** Есть ли сигнал; включён ли объект, видно рядом. */
export function Signal({ unit, on }: { unit: Unit; on: boolean }) {
  const t = useT();
  if (!on) return <span className="cs-empty">{t(unit.kind === "channel" ? "ips.off" : "ips.offCam")}</span>;
  const lost = unit.status?.link === "offline";
  return <span className={lost ? "bd off" : "bd"}>{t(lost ? "ips.lost" : "ips.signal")}</span>;
}
