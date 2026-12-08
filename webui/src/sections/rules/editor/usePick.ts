import { useState } from "react";
import type { RuleTarget } from "../../../core/api/gen/contract.schemas";
import type { Devices } from "../deviceMap";
import { NO_TARGET } from "../model";

type Item = RuleTarget["include"][number];
/** Что отмечают в окне: «server:uid» — область, «uid» — устройство. */
export const tokOf = (i: Item) => (i.area === undefined ? i.uid : `${i.area}:${i.uid}`);
export function itemOf(tok: string): Item {
  const [area = "", uid] = tok.split(":");
  return /^(folder|server|domain):/.test(tok) && uid ? { area, uid } : { uid: tok };
}

/** Состояние окна выбора цели. */
export function usePick(target: RuleTarget | null, map: Devices | null, single: boolean) {
  const [value, setValue] = useState<RuleTarget>(() => {
    // Единственная битая ссылка заменяется выбором
    const alone = target && target.gone.length === 1 && !target.include.length;
    return !target || alone ? NO_TARGET : target;
  });
  const toks = value.include.map(tokOf);
  const has = (tok: string) => toks.includes(tok);
  const coverOf = (include: readonly Item[]) =>
    new Set(include.flatMap((i) => (i.area === undefined ? [] : (map?.inArea(i.area, i.uid) ?? []).map((u) => u.uid))));
  const cover = coverOf(value.include);

  /** Область уже входит в другую выбранную */
  const isInside = ({ area, uid }: Item): boolean => {
    if (!map || area === undefined || area === "domain") return false;
    const unit = map.byId.get(uid);
    if (unit?.domainId && has(`domain:${unit.domainId}`)) return true;
    return (
      area === "folder" &&
      map
        .folderChain(uid)
        .slice(1)
        .some((id) => has(`folder:${id}`))
    );
  };
  // Исключают только из области: убрали область — исключение уходит с ней
  const setInclude = (include: Item[], exclude = value.exclude) => {
    const left = coverOf(include);
    setValue({ ...value, fromEvent: false, include, exclude: exclude.filter((id) => left.has(id)) });
  };
  const toggle = (tok: string) => {
    if (single) setValue(has(tok) ? NO_TARGET : { ...NO_TARGET, include: [itemOf(tok)] });
    else if (value.exclude.includes(tok))
      setInclude(
        value.include,
        value.exclude.filter((id) => id !== tok),
      );
    else setInclude(has(tok) ? value.include.filter((i) => tokOf(i) !== tok) : [...value.include, itemOf(tok)]);
  };
  /** Галочка состава: снятая — исключение из области */
  const setMember = (uid: string, on: boolean) => {
    if (on)
      setInclude(
        value.include,
        value.exclude.filter((id) => id !== uid),
      );
    else
      setInclude(
        value.include.filter((i) => tokOf(i) !== uid),
        [...value.exclude, uid],
      );
  };
  const devices = (exclude: readonly string[]) => {
    const ids = new Set([...cover, ...value.include.flatMap((i) => (i.area === undefined ? [i.uid] : []))]);
    for (const id of exclude) ids.delete(id);
    return [...ids].flatMap((id) => map?.byId.get(id) ?? []);
  };
  return {
    value,
    has,
    cover,
    isInside,
    toggle,
    setMember,
    /** Выбранное без исключений и вместе с ними */
    chosen: devices(value.exclude),
    members: devices([]),
    toggleFromEvent: () => setValue(value.fromEvent ? NO_TARGET : { ...NO_TARGET, fromEvent: true }),
    dropGone: (name: string) => setValue({ ...value, gone: value.gone.filter((x) => x !== name) }),
    clear: () => setValue(NO_TARGET),
  };
}
export type Pick = ReturnType<typeof usePick>;
