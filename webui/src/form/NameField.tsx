import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { shown } from "../core/draft/draft";
import { editUnit, useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { unitsQuery } from "../core/units/lists";

const domains = unitsQuery({ implements: "core.domain/1" });

/** Имя объекта: правка — в черновик. */
export function NameField({ unit }: { unit: Unit }) {
  const t = useT();
  const system = useSystem();
  const maxLength = system.kinds.get(unit.kind)?.nameSchema?.maxLength;
  const id = useId();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const refused = useDrafts((s) => s.errors[unit.uid])?.some((e) => e.field === "/name") === true;
  const value = shown(unit, draft, ["name"]);
  // Пустое имя в черновик не идёт, как в старой: поле держит набранное и говорит «Укажите имя»
  const [blank, setBlank] = useState<string | null>(null);
  const name = blank ?? (typeof value === "string" ? value : "");
  const ofDomain = isOf(system, unit.kind, "core.domain/1");
  const edited = name !== unit.name;
  const others = useQuery({ ...domains, enabled: ofDomain && edited }).data ?? [];
  const key = name.trim().toLowerCase();
  const taken = ofDomain && edited && others.some((d) => d.uid !== unit.uid && d.name.trim().toLowerCase() === key);
  const error = !key
    ? t(ofDomain ? "name.domainEmpty" : "problem.NAME_REQUIRED")
    : taken
      ? t("name.domainTaken")
      : null;
  const bad = refused || error !== null;
  return (
    <div>
      <label htmlFor={id}>{t("card.name")}</label>
      <input
        id={id}
        type="text"
        className={bad ? "bad sf-bad" : undefined}
        aria-invalid={bad}
        aria-describedby={error ? `${id}e` : undefined}
        maxLength={maxLength}
        value={name}
        onChange={({ target: { value: typed } }) => {
          const empty = !typed.trim();
          setBlank(empty ? typed : null);
          editUnit(unit, ["name"], empty ? unit.name : typed);
        }}
      />
      {error && (
        <div className="fld-err" id={`${id}e`} role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
