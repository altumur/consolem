import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listUnitEntries } from "../../../core/api/gen/contract";
import type { ListEntry } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSettled } from "../../../form/export/useOrder";

const FOUND = 100;
const nameOf = (e: ListEntry) => [e.plate, e.name].filter(Boolean).join(" · ") || e.id;

interface Props {
  /** Список лиц или номеров */
  list: string;
  value: unknown;
  onChange: (id: string | undefined) => void;
}
/** Запись списка лиц или номеров: список бывает большой, поэтому с поиском. */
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
  const entries = new Map([...(chosen ?? []), ...(found ?? [])].map((e) => [e.id, e]));
  return (
    <div className="rl-f">
      <input
        type="search"
        aria-label={t("rules.entryFind")}
        placeholder={t("rules.entryFind")}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />
      <select aria-label={t("rules.entry")} value={id} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">{t("rules.entryAny")}</option>
        {id && !entries.has(id) && <option value={id}>{t("rules.entryGone")}</option>}
        {[...entries.values()].map((e) => (
          <option key={e.id} value={e.id}>
            {nameOf(e)}
          </option>
        ))}
      </select>
    </div>
  );
}
