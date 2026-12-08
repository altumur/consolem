export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Своя правка поверх чужой: поля, которые человек изменил, — его, остальные — как теперь на сервере. */
export function rebase<T extends object>(before: T, mine: T, now: T): T {
  const was = new Map(Object.entries(before));
  const own = new Map(Object.entries(mine));
  const edited = (key: string) => !same(was.get(key), own.get(key));
  const merged = { ...now, ...Object.fromEntries([...own].filter(([key]) => edited(key))) };
  // Порядок полей — как в now: правку сравнивают строкой JSON
  return Object.fromEntries(Object.entries(merged).filter(([key]) => own.has(key) || !edited(key))) as T;
}
