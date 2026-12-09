import { useQuery } from "@tanstack/react-query";
import { kindsQuery } from "../core/kinds/queries";
import { useSystem } from "../core/kinds/SystemProvider";

/**
 * Свойства вида сверх его профилей: их нет ни в одном Profile.properties профилей, которые вид объявил (implements).
 * «Все параметры» отмечает их «сверх профиля», как в старой. Профиля вида система не назвала — не отмечаем.
 */
export function useBeyondProfile(kind: string): ReadonlySet<string> {
  const { kinds } = useSystem();
  const profiles = useQuery(kindsQuery).data?.list.profiles ?? [];
  const own = kinds.get(kind)?.implements ?? [];
  const known = profiles.filter((p) => own.includes(p.id));
  if (!known.length) return NONE;
  const covered = new Set(known.flatMap((p) => p.properties ?? []));
  const all = Object.keys((kinds.get(kind)?.schema as { properties?: object } | undefined)?.properties ?? {});
  return new Set(all.filter((name) => !covered.has(name)));
}
const NONE: ReadonlySet<string> = new Set();
