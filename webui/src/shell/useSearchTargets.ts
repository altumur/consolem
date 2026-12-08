import { useQuery } from "@tanstack/react-query";
import { chatFromSearch } from "../assistant/store";
import { useTurn } from "../assistant/useTurn";
import { listUnits } from "../core/api/gen/contract";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { useNames } from "../form/RefField";
import { searchKinds, setQuery } from "../tree/filter";
import { useTreeView } from "../tree/useTree";
import { type IconName } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";
import { appLabel } from "./Rail";
import { SECTIONS } from "./sections";

const FOUND = 20;
const RECENT = 6;

export interface Target {
  id: string;
  head: string;
  title: string;
  sub?: string;
  /** Что будет, справа */
  mark?: string;
  icon: IconName | null;
  go: () => void;
  /** Дерево остаётся сужённым */
  keep?: boolean;
}

/** Что предложить в списке поиска. ask — вопрос ассистенту. */
export function useSearchTargets(
  q: string,
  typed: string,
  open: boolean,
): { targets: Target[]; ask: Target | undefined } {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const { apps, kinds } = system;
  const send = useTurn();
  const { slice } = useTreeView();
  const place = useNav((s) => s.place);
  const steps = useNav((s) => s.steps);
  const go = useNav((s) => s.go);

  const inTree = searchKinds(kinds, slice);
  const elsewhere = searchKinds(kinds, "all").filter((k) => !inTree.includes(k));
  const others = useQuery({
    queryKey: ["units", "elsewhere", slice, q],
    enabled: open && q.length > 1 && elsewhere.length > 0,
    staleTime: 0,
    queryFn: () => listUnits({ q, kind: elsewhere.join(","), limit: FOUND }),
  });
  const recentIds = [...new Set(steps.toReversed().flatMap((s) => s.place.node ?? []))].slice(0, RECENT);
  const names = useNames(open && !q ? recentIds : []);

  const openUnit = (node: string) => () => {
    go({ app: "hw", node, tab: "gen" }, { link: true });
  };
  const sections = apps.map((a): Target => ({
    id: `app:${a.id}`,
    head: t("search.sections"),
    title: appLabel(a, t, text),
    icon: "list",
    go: () => {
      go({ app: a.id });
    },
  }));
  const ask: Target[] =
    system.feature("assist") && typed.trim()
      ? [
          {
            id: "ask",
            head: "",
            title: t("search.ask"),
            sub: typed,
            mark: t("asst.new"),
            icon: "message-square",
            go: () => {
              void send(chatFromSearch(typed), typed);
            },
          },
        ]
      : [];
  const targets: Target[] = q
    ? [
        ...ask,
        ...(/^\d+$/.test(q)
          ? [
              {
                id: "number",
                head: t("search.filter"),
                title: t("search.number", { q }),
                icon: "search" as const,
                keep: true,
                go: () => {
                  setQuery(q, true);
                  go({ ...place, app: "hw" });
                },
              },
            ]
          : []),
        ...sections.filter((s) => s.title.toLowerCase().includes(q.toLowerCase())),
        ...apps
          .flatMap((a) => SECTIONS[a.id]?.finds?.(system, t) ?? [])
          .filter((f) => f.title.toLowerCase().includes(q.toLowerCase()))
          .slice(0, FOUND)
          .map((f): Target => ({
            id: `${f.sub} ${f.title}`,
            head: f.head ?? t("search.settings"),
            title: f.title,
            sub: f.sub,
            icon: "settings",
            go: () => {
              go(f.place, { link: true });
            },
          })),
        ...(others.data?.items ?? []).map((u): Target => ({
          id: u.uid,
          head: t("search.elsewhere"),
          title: u.name,
          sub: text(kinds.get(u.kind)?.label),
          icon: kindIcon(kinds.get(u.kind)?.icon ?? u.kind),
          go: openUnit(u.uid),
        })),
      ]
    : [
        ...recentIds.flatMap((id): Target[] => {
          const title = names.get(id);
          return title === undefined ? [] : [{ id, head: t("search.recent"), title, icon: null, go: openUnit(id) }];
        }),
        ...sections,
      ];
  return { targets, ask: ask[0] };
}
