import type { DiscoveryCandidate } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { FoundCard } from "../../../form/add/FoundCard";
import type { Facts } from "../../../form/add/useFacts";
import { editCandidate, type useFound } from "../../../form/add/useFound";
import { useView } from "../../../form/add/ViewMenu";
import { Button } from "../../../ui/Button";
import { Marked } from "../../../ui/Marked";
import type { DeviceRow } from "./useDeviceRows";

interface LineProps {
  row: DeviceRow;
  /** Что ищут */
  q: string;
  marked: boolean;
  onMark: (on: boolean) => void;
  onOpen: () => void;
}
/** Устройство домена. */
export function DeviceLine({ row, q, marked, onMark, onOpen }: LineProps) {
  const t = useT();
  const text = (value: string) => <Marked text={value} q={q} />;
  return (
    <tr className={marked ? "gtbl-r lan-r ts-on" : "gtbl-r lan-r"} data-unit={row.id} onClick={onOpen}>
      <td className="lan-chk">
        <input
          type="checkbox"
          className="ts-chk"
          aria-label={row.name}
          checked={marked}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onMark(e.target.checked)}
        />
      </td>
      <td>
        <span className="lan-name">{text(row.name)}</span>
        <span className="lan-sub">{[row.vendor, row.model].filter(Boolean).join(" · ")}</span>
      </td>
      <td>{text(row.ip)}</td>
      <td>{text(row.mac)}</td>
      <td>{text(row.vendor)}</td>
      <td>{text(row.model)}</td>
      <td>
        <span className={`lan-bind lan-bind-${row.place}`}>{row.where}</span>
      </td>
      <td className="lan-act">
        <Button small disabled title={t("domain.alreadyHere")}>
          {t("domain.toDomain")}
        </Button>
      </td>
    </tr>
  );
}

interface FoundProps {
  span: number;
  candidate: DiscoveryCandidate;
  facts: Facts;
  found: ReturnType<typeof useFound>;
  marked: boolean;
  onMark: (on: boolean) => void;
  onPut: () => void;
}
/** Найденное в сети: его ещё нет в системе. */
export function FoundLine({ span, candidate, facts, found, marked, onMark, onPut }: FoundProps) {
  const [view] = useView();
  return (
    <tr className="lan-net">
      <td colSpan={span}>
        <FoundCard
          candidate={candidate}
          device={found.deviceOf(candidate)}
          facts={facts}
          serverId={found.serverOf(candidate)}
          view={view}
          marked={marked}
          onMark={onMark}
          onChange={(d) => editCandidate(candidate.id, d)}
          onPut={onPut}
        />
      </td>
    </tr>
  );
}
