import type { ProfileCard } from "../../core/kinds/card";
import { lazyPart } from "../../ui/lazyPart";
import { ReplicationValue } from "./ReplicationValue";
import { SizeValue } from "../../form/storage/SizeField";

export const edgeCard: ProfileCard = {
  for: "vms.edge/1",
  tabs: () => [
    { id: "rep", label: "edge.tab.rep" },
    { id: "gen", label: "edge.tab.gen" },
  ],
  Card: lazyPart(async () => (await import("./EdgeCard")).EdgeCard),
  planValues: { sizeBytes: SizeValue, replication: ReplicationValue },
  planNames: { replication: "edge.constant" },
};
