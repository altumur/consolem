import type { ComponentType } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import type { FieldSchema } from "../../form/schema";
import { useUnitSchema } from "../../form/useUnitSchema";
import { GenTab } from "./GenTab";
import { RecTab } from "./rec/RecTab";
import { ViewTab } from "./view/ViewTab";

const TABS: Record<string, ComponentType<{ unit: Unit; schema: FieldSchema }>> = {
  view: ViewTab,
  gen: GenTab,
  rec: RecTab,
};

export function CameraCard({ unit, tab }: { unit: Unit; tab: string }) {
  const schema = useUnitSchema(unit);
  const Tab = TABS[tab];
  return schema && Tab ? <Tab unit={unit} schema={schema} /> : null;
}
