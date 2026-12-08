import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listUnitEntries } from "../../../core/api/gen/contract";
import type { ListEntry } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSettled } from "../../../form/export/useOrder";
import { Combo, type ComboOption } from "../../../ui/Combo";

const FOUND = 100;
const optionOf = ({ id, plate, name }: ListEntry): ComboOption =>
  plate ? { value: id, label: plate, ...(name && { sub: name }) } : { value: id, label: name || id };

interface Props {
  /** Список лиц или номеров */
  list: string;
  value: unknown;
  onChange: (id: string | undefined) => void;
}
/** Запись списка лиц или номеров: список бывает большой, его ищет сервер. */
export function EntryField({ list, value, onChange }: Props) {
  const t = useT();
  const [typed, setTyped] = useState("");
  const q = useSettled(typed.trim());
  const id = typeof value === "string" ? value : "";
  const found = useQuery({
    queryKey: ["entries", list, q],
    placeholderData: keepPreviousData,
    queryFn: async () => (await listUnitEntries(list, { limit: FOUND, ...(q && { q }) })).items,
  }).data;
  const chosen = useQuery({
    queryKey: ["entries", list, "", id],
    enabled: id !== "",
    queryFn: async () => (await listUnitEntries(list, { ids: id })).items,
  }).data;
  const entries = new Map([...(chosen ?? []), ...(found ?? [])].map((e) => [e.id, optionOf(e)]));
  if (chosen && !entries.has(id)) entries.set(id, { value: id, label: t("rules.entryGone") });
  return (
    <div className="rl-f rl-ent">
      <Combo
        label={t("rules.entry")}
        placeholder={t("rules.entryFind")}
        value={id}
        // «Любая» — только без слов поиска: иначе Enter взял бы её
        options={[...(typed ? [] : [{ value: "", label: t("rules.entryAny") }]), ...entries.values()]}
        onType={setTyped}
        onChange={(next) => onChange(next || undefined)}
      />
    </div>
  );
}
