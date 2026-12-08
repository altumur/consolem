import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useDomains } from "../../../core/domain/domain";

/** Вид маски приватности: его задаёт опция домена камеры. */
export function useMaskLook(camera: Unit): { domain: Unit | undefined; look: "black" | "mosaic" } {
  const domain = useDomains().data?.find((d) => d.uid === camera.domainId);
  return { domain, look: domain?.properties["privacyMask"] === "black" ? "black" : "mosaic" };
}
