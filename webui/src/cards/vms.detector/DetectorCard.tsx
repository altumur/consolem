import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { unitQuery } from "../../core/units/queries";
import { SchemaCard } from "../../form/SchemaCard";
import type { FieldSchema } from "../../form/schema";
import { useUnitSchema } from "../../form/useUnitSchema";
import { Icon } from "../../ui/Icon";
import { DetectorWindow } from "./DetectorWindow";

export function DetectorCard({ unit }: { unit: Unit }) {
  return <Detector unit={unit} sub={null} />;
}

export function SubdetectorCard({ unit }: { unit: Unit }) {
  const detector = useParent(unit);
  return detector && <Detector key={unit.uid} unit={detector} sub={unit.uid} />;
}

function useParent({ parentId }: Unit): Unit | undefined {
  return useQuery({ ...unitQuery(parentId ?? ""), enabled: !!parentId }).data;
}

function Detector({ unit, sub }: { unit: Unit; sub: string | null }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const [all, setAll] = useState(false);
  const camera = useParent(unit);
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  if (all) return <AllParams unit={unit} schema={schema} onBack={() => setAll(false)} />;
  return (
    <>
      {camera && (
        <button
          type="button"
          className="lk dl-back"
          onClick={() => go({ app: "hw", node: camera.uid, tab: "det" }, { link: true })}
        >
          <Icon name="chevron-left" />
          {t("det.back", { name: camera.name })}
        </button>
      )}
      <DetectorWindow unit={unit} schema={schema} camera={camera ?? null} sub={sub} onAll={() => setAll(true)} />
    </>
  );
}

function AllParams({ unit, schema, onBack }: { unit: Unit; schema: FieldSchema; onBack: () => void }) {
  const t = useT();
  return (
    <>
      <div className="nt">
        {t("det.all.note")}{" "}
        <button type="button" className="lk" onClick={onBack}>
          {t("det.all.back")}
        </button>
      </div>
      <SchemaCard unit={unit} schema={schema} tab="gen" />
    </>
  );
}
