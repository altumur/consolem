import { compareText } from "../../../core/i18n/compare";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useDeviceWords, type Devices } from "../deviceMap";
import { useReference } from "../queries";
import { folderPath } from "../targetWords";
import type { RuleWords } from "../words";
import type { PickRowData } from "./PickRow";
import type { Pick } from "./usePick";

interface Args {
  map: Devices;
  pick: Pick;
  kinds: readonly string[];
  words: RuleWords;
  /** Только одно устройство: области отметить нельзя */
  single: boolean;
  isOpen: (key: string) => boolean;
}
const NAMED = 3;
const shortServer = (name: string) => name.replace(/^(Сервер|Server)\s*[—–-]\s*/i, "");
const byName = (a: Unit, b: Unit) => compareText(a.name, b.name, true);
interface Branch {
  unit: Unit;
  kids: Map<string, Branch>;
}

/** Строки окна выбора: области, устройства, найденное. */
export function usePickRows({ map, pick, kinds, words, single, isOpen }: Args) {
  const t = useT();
  const { kinds: known } = useSystem();
  const { kind } = useDeviceWords(map);
  const allowed = useReference()?.ruleTargets.areas ?? [];
  const fits = new Set(kinds);
  const folders = new Map(map.folders.map((f) => [f.uid, f]));

  const area = (
    code: "domain" | "server" | "folder",
    u: Unit,
    row: Omit<PickRowData, "label" | "tok">,
    label: string,
  ) => {
    const list = map.inArea(code, u.uid);
    const n = list.length;
    const out: PickRowData = { ...row, label };
    if (single || !allowed.includes(code)) return out;
    const what = words.count(n, kinds);
    // Домен называет устройства по порядку серверов
    const place = (x: Unit) => map.servers.findIndex((s) => s.uid === map.serverOf(x)) >>> 0;
    const first = [...list]
      .sort((a, b) => place(a) - place(b))
      .slice(0, NAMED)
      .map((x) => x.name);
    const names = first.join(", ") + (n > NAMED ? "…" : "");
    const full = t(`rules.area.${code}`, { name: code === "server" ? shortServer(u.name) : u.name });
    return {
      ...out,
      tok: `${code}:${u.uid}`,
      // По первым именам видно, та ли это область
      count: n > 1 ? `${what}: ${names}` : what,
      zero: n === 0,
      inside: pick.isInside({ area: code, uid: u.uid }),
      title: t("rules.target.areaNote", { area: full, what }),
    };
  };
  const domainName = (d: Unit) =>
    t(words.noun(kinds) === "server" ? "rules.target.allServers" : "rules.target.domain", { name: d.name });
  const domainRow = (d: Unit) =>
    area("domain", d, { key: `dom:${d.uid}`, level: 1, open: isOpen(`dom:${d.uid}`) }, domainName(d));
  const serversOf = (d: Unit) => map.servers.filter((s) => s.domainId === d.uid);
  const rootFolders = (d: Unit) => map.folders.filter((f) => f.domainId === d.uid && f.parentId === null);

  // Событие сервера: в окне сервер — сам объект, а не область
  const isServer = words.noun(kinds) === "server";
  const serverRow = (s: Unit, level: number): PickRowData => ({
    key: `dt:${s.uid}`,
    level,
    label: shortServer(s.name),
    ...ownMark(s),
  });
  const ownMark = (u: Unit) => {
    const excluded = pick.value.exclude.includes(u.uid);
    return {
      tok: u.uid,
      inside: !pick.has(u.uid) && !excluded && pick.cover.has(u.uid),
      note: excluded ? t("rules.target.isExcluded") : "",
    };
  };

  const folderRows = (list: readonly Unit[], level: number): PickRowData[] =>
    list.flatMap((f) => {
      const key = `fol:${f.uid}`;
      const kids = map.folders.filter((x) => x.parentId === f.uid);
      const open = isOpen(key);
      return [
        area("folder", f, { key, level, open: kids.length ? open : undefined }, f.name),
        ...(kids.length && open ? folderRows(kids, level + 1) : []),
      ];
    });
  /** Домен → серверы и папки */
  const areas = (): PickRowData[] =>
    map.domains.flatMap((d) => {
      const head = domainRow(d);
      if (!head.open) return [head];
      const servers = `srvs:${d.uid}`;
      const all = `fols:${d.uid}`;
      return [
        head,
        { key: servers, level: 2, label: t("rules.target.servers"), open: isOpen(servers) },
        ...(isOpen(servers)
          ? serversOf(d).map((s) =>
              isServer ? serverRow(s, 3) : area("server", s, { key: `server:${s.uid}`, level: 3 }, shortServer(s.name)),
            )
          : []),
        { key: all, level: 2, label: t("rules.target.folders"), open: isOpen(all) },
        ...(isOpen(all) ? folderRows(rootFolders(d), 3) : []),
      ];
    });

  const isArchive = (u: Unit) => known.get(u.kind)?.implements?.includes("vms.archive/1") ?? false;
  const branches = (units: readonly Unit[]): Map<string, Branch> => {
    const root = new Map<string, Branch>();
    for (const u of units) {
      let level = root;
      for (const x of map.path(u)) {
        const at = level.get(x.uid) ?? { unit: x, kids: new Map<string, Branch>() };
        level.set(x.uid, at);
        level = at.kids;
      }
    }
    return root;
  };
  const deviceRows = (kids: ReadonlyMap<string, Branch>, level: number): PickRowData[] =>
    [...kids.values()]
      .sort((a, b) => byName(a.unit, b.unit))
      .flatMap(({ unit: u, kids: below }) => {
        const key = `dt:${u.uid}`;
        const row = { key, level, label: u.name, open: below.size ? isOpen(key) : undefined };
        const own: PickRowData = fits.has(u.kind) ? { ...row, ...ownMark(u) } : { ...row, plain: true, note: kind(u) };
        return [own, ...(below.size && isOpen(key) ? deviceRows(below, level + 1) : [])];
      });
  /** Домен → серверы → устройства */
  const devices = (): PickRowData[] =>
    map.domains.flatMap((d) => {
      const head = domainRow(d);
      if (!head.open) return [head];
      const own = map.devices.filter((u) => u.domainId === d.uid);
      const archives = own.filter(isArchive);
      const rest = own.filter((u) => !isArchive(u));
      const group = (key: string, label: string, units: readonly Unit[]): PickRowData[] =>
        units.length
          ? [
              { key, level: 2, label, open: isOpen(key), plain: true },
              ...(isOpen(key) ? deviceRows(branches(units), 3) : []),
            ]
          : [];
      return [
        head,
        ...serversOf(d).flatMap((s) => {
          if (isServer) return [serverRow(s, 2)];
          const key = `dt:s:${s.uid}`;
          const units = rest.filter((u) => map.serverOf(u) === s.uid);
          const open = units.length ? isOpen(key) : undefined;
          return [
            area("server", s, { key, level: 2, open }, shortServer(s.name)),
            ...(open ? deviceRows(branches(units), 3) : []),
          ];
        }),
        ...group(`dt:st:${d.uid}`, t("rules.target.archives"), archives),
        ...group(
          `dt:lost:${d.uid}`,
          t("rules.target.noServer"),
          rest.filter((u) => map.serverOf(u) === null),
        ),
      ];
    });

  /** Области, в имени которых есть слова поиска */
  const foundAreas = (hit: (...texts: string[]) => boolean): PickRowData[] =>
    single
      ? []
      : map.domains.flatMap((d) => [
          ...(hit(d.name, t("rules.target.word.domain"), domainName(d))
            ? [area("domain", d, { key: `dom:${d.uid}`, level: 1 }, domainName(d))]
            : []),
          ...serversOf(d)
            .filter((s) => !isServer && hit(s.name, t("rules.target.word.server")))
            .map((s) =>
              area(
                "server",
                s,
                { key: `server:${s.uid}`, level: 1 },
                t("rules.target.server", { name: shortServer(s.name) }),
              ),
            ),
          ...map.folders
            .filter(
              (f) => f.domainId === d.uid && hit(f.name, folderPath(f.uid, folders), t("rules.target.word.folder")),
            )
            .map((f) =>
              area(
                "folder",
                f,
                { key: `fol:${f.uid}`, level: 1 },
                t("rules.target.folder", { name: folderPath(f.uid, folders) }),
              ),
            ),
        ]);
  return { areas, devices, foundAreas };
}
