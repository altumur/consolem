import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import type { ProfileCard } from "../../core/kinds/card";
import type { System } from "../../core/kinds/system";
import { asFields, entries, solve } from "../../form/schema";
import { useChildren } from "../../form/useChildren";
import { useUnitSchema } from "../../form/useUnitSchema";
import { BOARD_TAB, BoardTab } from "./BoardTab";
import { partsOf, usePartsOf } from "./parts";
import { PlanNote } from "./PlanNote";
import { rangesText } from "./ranges";
import { lazyPart } from "../../ui/lazyPart";

const ChanTab = lazyPart(async () => (await import("./ChanTab")).ChanTab);
const EventsTab = lazyPart(async () => (await import("./EventsTab")).EventsTab);
const GenTab = lazyPart(async () => (await import("./GenTab")).GenTab);
const RecTab = lazyPart(async () => (await import("./RecTab")).RecTab);

/** IP-сервер: регистратор, плата ввода-вывода, SIP-устройство. */
function RecorderCard({ unit, tab }: { unit: Unit; tab: string }) {
  const schema = useUnitSchema(unit);
  const children = useChildren(unit.uid);
  const parts = usePartsOf(children ?? []);
  if (!schema || !children) return null;
  const common = { unit, schema, parts };
  switch (tab) {
    case "chan":
      return <ChanTab {...common} />;
    case "iob":
      return <BoardTab {...common} />;
    case "rec":
      return <RecTab {...common} />;
    case "evs":
      return <EventsTab parts={parts} />;
    default:
      return <GenTab {...common} />;
  }
}

const isBoard = (unit: Unit, { kinds }: System) =>
  entries(solve(asFields(kinds.get(unit.kind)?.schema), unit.properties)).some(
    ([, p]) => p["x-ui-tab"]?.key === BOARD_TAB,
  );

export const recorderCard: ProfileCard = {
  for: "kind:ipsrv",
  tabsByChildren: true,
  tabs: (unit, system, children) => {
    const { cameras, eventSources } = partsOf(children, (u, profile) => isOf(system, u.kind, profile));
    return [
      { id: "gen", label: "ips.tab.gen" as const },
      { id: "chan", label: "ips.tab.chan" as const },
      ...(isBoard(unit, system) ? [{ id: "iob", label: "ips.tab.iob" as const }] : []),
      ...(cameras.length ? [{ id: "rec", label: "ips.tab.rec" as const }] : []),
      ...(eventSources.length ? [{ id: "evs", label: "ips.tab.evs" as const }] : []),
    ];
  },
  Card: RecorderCard,
  PlanNote,
  // Режим настроек — словами переключателя, как в старой: «Отправлять настройки устройству», выключено → включено
  planNames: { channelRanges: "ips.ranges", streamsMode: "cam.send" },
  planWords: {
    channelRanges: rangesText,
    streamsMode: (v, t) => t(v === "console" ? "common.on" : "common.off"),
  },
};
