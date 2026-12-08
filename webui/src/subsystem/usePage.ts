import { useState } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useLanguage } from "../core/i18n/language";
import { hasUnitPage } from "../core/kinds/system";
import { useSystem } from "../core/kinds/SystemProvider";

/** Загрузка страницы: причина сбоя и «Загрузить снова». Сменился язык — страница загружается заново. */
export function useLoad() {
  const lang = useLanguage();
  const [load, setLoad] = useState({ attempt: 0, lang, failed: null as string | null });
  const current = load.lang === lang ? load : { attempt: 0, lang, failed: null };
  return {
    key: `${lang}${current.attempt}`,
    /** Почему страницы нет; null — загружается или открыта */
    failed: current.failed,
    fail: (failed: string) => {
      setLoad({ ...current, failed });
    },
    retry: () => {
      setLoad({ ...current, attempt: current.attempt + 1, failed: null });
    },
  };
}

/** Своя страница объекта: ступень 1 из трёх. */
export function usePage(unit: Unit) {
  const load = useLoad();
  const exists = hasUnitPage(useSystem(), unit);
  return { ...load, exists, open: exists && load.failed === null };
}
