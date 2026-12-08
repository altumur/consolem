import type { Unit } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { CamerasTable } from "../../form/storage/cameras/CamerasTable";
import { EdgeList } from "../../form/storage/EdgeList";
import { useStorages } from "../../form/storage/useVolumes";
import { HeldCopies } from "./HeldCopies";
import { NoCameras } from "./NoCameras";
import { Params } from "./Params";
import { Volumes } from "./Volumes";

export function ArchiveCard({ unit, tab }: { unit: Unit; tab: string }) {
  switch (tab) {
    case "cams":
      return (
        <section className="card">
          <div className="cb">
            <CamerasTable key={unit.uid} place={unit} targets={[unit.uid]} />
          </div>
        </section>
      );
    case "edge":
      return <EdgeList key={unit.uid} archive={unit} />;
    default:
      return <Storage unit={unit} />;
  }
}

function Storage({ unit }: { unit: Unit }) {
  const { can } = useSystem();
  const { volumes } = useStorages(unit.domainId ?? null);
  const own = volumes.filter((v) => v.parentId === unit.uid);
  return (
    <>
      <NoCameras unit={unit} />
      <Params unit={unit} volumes={own} />
      <Volumes unit={unit} volumes={own} />
      {can("listRules") && <HeldCopies unit={unit} />}
    </>
  );
}
