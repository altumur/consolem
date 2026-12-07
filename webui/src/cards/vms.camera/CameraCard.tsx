import type { Unit } from "../../core/api/gen/contract.schemas";
import { useUnitSchema } from "../../form/useUnitSchema";
import { GenTab } from "./GenTab";

export function CameraCard({ unit }: { unit: Unit; tab: string }) {
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  return <GenTab unit={unit} schema={schema} />;
}
