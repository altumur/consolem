import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";
import type { ListUnitsParams } from "../core/api/gen/contract.schemas";
import { firstUnitsQuery } from "../core/units/lists";

/** Первые max объектов отбора. Всё не вошло — по слову ищет сервер; вошло — отбирает сам список. */
export function useFirstUnits(params: ListUnitsParams, max: number, typed: string, enabled = true) {
  const q = useDeferredValue(typed.trim());
  const base = useQuery({ ...firstUnitsQuery(params, max), enabled });
  const search = (base.data?.length ?? 0) > max && q !== "";
  const found = useQuery({
    ...firstUnitsQuery({ ...params, q }, max),
    enabled: search,
    placeholderData: keepPreviousData,
  });
  const data = search ? found.data : base.data;
  return {
    /** Без поиска */
    base: base.data?.slice(0, max),
    list: data?.slice(0, max),
    /** Показаны не все: есть ещё */
    more: (data?.length ?? 0) > max,
    error: base.error ?? found.error,
  };
}
