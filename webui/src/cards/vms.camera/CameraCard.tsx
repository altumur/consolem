import type { ComponentType } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import type { FieldSchema } from "../../form/schema";
import { useUnitSchema } from "../../form/useUnitSchema";
import { AccTab } from "./access/AccTab";
import { DeviceCommand } from "./config/DeviceCommand";
import { DetTab } from "./DetTab";
import { GenTab } from "./GenTab";
import { IoTab } from "./IoTab";
import { PtzTab } from "./ptz/PtzTab";
import { RecTab } from "./rec/RecTab";
import { VidTab } from "./streams/VidTab";
import { ViewTab } from "./view/ViewTab";

const TABS: Record<string, ComponentType<{ unit: Unit; schema: FieldSchema }>> = {
  view: ViewTab,
  gen: GenTab,
  vid: VidTab,
  ptz: PtzTab,
  rec: RecTab,
  det: DetTab,
  io: IoTab,
  acc: AccTab,
};

export function CameraCard({ unit, tab }: { unit: Unit; tab: string }) {
  const schema = useUnitSchema(unit);
  const Tab = TABS[tab] ?? GenTab;
  return (
    schema && (
      <>
        <Tab unit={unit} schema={schema} />
        <DeviceCommand unit={unit} />
      </>
    )
  );
}
