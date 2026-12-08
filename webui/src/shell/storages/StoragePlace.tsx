import type { Unit } from "../../core/api/gen/contract.schemas";
import type { ProfileCard } from "../../core/kinds/card";
import { hasProfile } from "../../core/kinds/system";
import { NewArchiveButton } from "../../form/storage/newArchive/NewArchiveButton";
import { isAllocated } from "../../tree/servers/useServerMove";
import { CARDS } from "../cards";
import { lazyPart } from "../../ui/lazyPart";

const ArchivesTable = lazyPart(async () => (await import("./ArchivesTable")).ArchivesTable);
const EdgeOverview = lazyPart(async () => (await import("./EdgeOverview")).EdgeOverview);

const PLACES = ["core.domain/1", "vms.server/1"];

/** Срез «Хранилища»: домен и сервер показывают сначала свои хранилища. */
const withStorages = (card: ProfileCard): ProfileCard => {
  const { Card } = card;
  return {
    ...card,
    tabs: (unit, system, children) => {
      const own = card.tabs(unit, system, children);
      if (!isAllocated(unit) || !hasProfile(system.kinds, "vms.archive/1")) return own;
      const edges = hasProfile(system.kinds, "vms.edge/1");
      return [
        { id: "stor", label: "tree.slice.arch" },
        ...(edges ? [{ id: "edges", label: "edge.list" } as const] : []),
        ...own.filter((x) => x.id === "gen"),
      ];
    },
    Card: function StoragePlace({ unit, tab }: { unit: Unit; tab: string }) {
      if (tab === "stor") return <ArchivesTable key={unit.uid} place={unit} />;
      if (tab === "edges") return <EdgeOverview key={unit.uid} place={unit} />;
      return <Card unit={unit} tab={tab} />;
    },
    HeadActions: ({ unit }) => (isAllocated(unit) ? <NewArchiveButton place={unit} /> : null),
  };
};

export const STORAGE_CARDS = CARDS.map((card) => (PLACES.includes(card.for) ? withStorages(card) : card));
