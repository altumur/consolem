import type { LicenseKey, LicenseKeyFeature, LicenseKeyPatch, Unit } from "../../../core/api/gen/contract.schemas";
import { isOffline } from "../useSettings";

/** Ключ с его доменами. Домен без ключа — карточка без key. */
export interface KeyCard {
  id: string;
  key: LicenseKey | null;
  domains: Unit[];
  state: LicenseKey["state"] | "missing" | "unassigned" | "offline";
  features: LicenseKeyFeature[];
}

const ORDER = [
  "cameras",
  "acfa",
  "faceSearch",
  "faceRt",
  "lpr",
  "videoAnalytics",
  "privacyMasking",
  "tagTrackPro",
  "fire",
];
const place = (code: string) => (ORDER.includes(code) ? ORDER.indexOf(code) : ORDER.length);

/** Функция, которой в ключе нет, не показывается. */
const featuresOf = (key: LicenseKey) =>
  key.features.filter((f) => f.total !== 0 || f.used > 0).toSorted((a, b) => place(a.code) - place(b.code));

export function cardOf(key: LicenseKey, all: readonly Unit[]): KeyCard {
  const domains = key.domainIds.flatMap((id) => all.find((d) => d.uid === id) ?? []);
  const state = !domains.length ? "unassigned" : domains.every(isOffline) ? "offline" : key.state;
  return { id: key.id, key, domains, state, features: featuresOf(key) };
}

/** Карточки выбранных доменов. Общий ключ виден целиком; ключ без доменов — когда выбраны все домены. */
export function cardsOf(keys: readonly LicenseKey[], all: readonly Unit[], shown: readonly Unit[]): KeyCard[] {
  const cards = keys.map((key) => cardOf(key, all));
  const bare = all
    .filter((d) => !keys.some((k) => k.domainIds.includes(d.uid)))
    .map<KeyCard>((d) => ({ id: d.uid, key: null, domains: [d], state: "missing", features: [] }));
  return [...cards, ...bare].filter((c) =>
    c.domains.length ? c.domains.some((d) => shown.includes(d)) : shown.length === all.length,
  );
}

export const shareOf = (feature: LicenseKeyFeature, domainId: string) =>
  feature.domains.find((d) => d.domainId === domainId) ?? { domainId, used: 0, limit: null };
export const isOver = ({ used, total }: LicenseKeyFeature) => total !== null && used > total;

export const daysLeft = (key: LicenseKey, now: number) =>
  key.expiresAt === null ? null : Math.ceil((Date.parse(key.expiresAt) - now) / 864e5);

/** Когда сервер последний раз получил данные домена */
export const observedAt = (card: KeyCard, domainId: string) =>
  card.features.map((f) => shareOf(f, domainId)).find((d) => d.observedAt)?.observedAt;

export type Issue = { level: 1 | 2 | 3; card: KeyCard } & (
  | { code: "missing" | "unassigned" | "mismatch" | "expired" | "expiring" }
  | { code: "over" | "full"; feature: LicenseKeyFeature }
  | { code: "limit"; feature: LicenseKeyFeature; domain: Unit; used: number; limit: number }
  | { code: "offline"; domain: Unit }
);

/** Что требует внимания: сначала срочное. */
export function issuesOf(cards: readonly KeyCard[]): Issue[] {
  return cards
    .flatMap((card): Issue[] => {
      const { state, features, domains } = card;
      if (state === "missing") return [{ level: 3, card, code: state }];
      if (state === "unassigned") return [{ level: 1, card, code: state }];
      const own: Issue[] = [];
      if (state === "mismatch" || state === "expired") own.push({ level: 3, card, code: state });
      for (const feature of features) if (isOver(feature)) own.push({ level: 3, card, code: "over", feature });
      if (state === "expiring") own.push({ level: 2, card, code: state });
      for (const feature of features)
        for (const domain of domains) {
          const { used, limit } = shareOf(feature, domain.uid);
          if (limit !== null && used >= limit)
            own.push({ level: used > limit ? 2 : 1, card, code: "limit", feature, domain, used, limit });
        }
      for (const feature of features)
        if (feature.used > 0 && feature.used === feature.total) own.push({ level: 1, card, code: "full", feature });
      for (const domain of domains) if (isOffline(domain)) own.push({ level: 1, card, code: "offline", domain });
      return own;
    })
    .toSorted((a, b) => b.level - a.level);
}

/** Лимиты: функция → домен → число. Пустая строка — поле ещё не заполнили, null — без ограничения */
export type Limits = Record<string, Record<string, number | "" | null>>;

export const limitsOf = (key: LicenseKey): Limits =>
  Object.fromEntries(
    key.features.map((f) => [f.code, Object.fromEntries(f.domains.map((d) => [d.domainId, d.limit]))]),
  );

/** Тело записи. Домены ключа, которых консоль не видит, остаются. У ключа на один домен лимитов нет. */
export function patchOf(
  key: LicenseKey,
  all: readonly Unit[],
  chosen: readonly string[],
  limits: Limits,
): LicenseKeyPatch {
  const hidden = key.domainIds.filter((id) => !all.some((d) => d.uid === id));
  const domainIds = [...hidden, ...chosen];
  return {
    domainIds,
    limits: chosen.flatMap((domainId) =>
      key.features.map(({ code }) => {
        const limit = domainIds.length > 1 ? limits[code]?.[domainId] : null;
        return { domainId, feature: code, limit: limit === undefined || limit === "" ? null : limit };
      }),
    ),
  };
}

/** Ключ как он есть — телом записи. */
export const asPatch = (key: LicenseKey): Required<LicenseKeyPatch> => ({
  domainIds: key.domainIds,
  limits: key.features.flatMap((f) =>
    f.domains
      .filter((d) => key.domainIds.includes(d.domainId))
      .map(({ domainId, limit }) => ({ domainId, feature: f.code, limit })),
  ),
});

/** Что вернуть при отмене. Сначала ключи, которые отдают домены: иначе сервер снимет домен с прежнего ключа второй раз. */
export function undoSteps(before: readonly LicenseKey[], now: readonly LicenseKey[]): LicenseKey[] {
  const gives = (key: LicenseKey) =>
    now.find((k) => k.id === key.id)?.domainIds.filter((id) => !key.domainIds.includes(id)).length ?? 0;
  return before
    .filter((key) => {
      const same = now.find((k) => k.id === key.id);
      return same && JSON.stringify(asPatch(same)) !== JSON.stringify(asPatch(key));
    })
    .toSorted((a, b) => gives(b) - gives(a));
}

export const keyOfDomain = (keys: readonly LicenseKey[], id: string) => keys.find((k) => k.domainIds.includes(id));
/** Сколько домен занимает сейчас, на каком бы ключе он ни был. */
export function usedIn(keys: readonly LicenseKey[], domainId: string, code: string): number {
  const feature = keyOfDomain(keys, domainId)?.features.find((f) => f.code === code);
  return feature ? shareOf(feature, domainId).used : 0;
}

export type LimitNote =
  | { code: "empty" | "none"; domain: string }
  | { code: "short"; domain: string; used: number; limit: number }
  | { code: "sum"; by: number }
  | { code: "rest"; n: number };

/** Сумма лимитов функции и что с ними не так. used — сколько домены занимают сейчас. */
export function checkLimits(
  total: number | null,
  domains: readonly { id: string; used: number; limit: number | "" | null }[],
) {
  const notes = domains.flatMap(({ id, used, limit }): LimitNote[] => {
    if (limit === "") return [{ code: "empty", domain: id }];
    if (limit !== null && limit < used) return [{ code: "short", domain: id, used, limit }];
    return limit === 0 ? [{ code: "none", domain: id }] : [];
  });
  const sum = domains.reduce((s, d) => s + (d.limit || 0), 0);
  const unlimited = domains.filter((d) => d.limit === null).length;
  if (total !== null && sum > total) notes.push({ code: "sum", by: sum - total });
  if (total !== null && !unlimited && sum < total) notes.push({ code: "rest", n: total - sum });
  return { sum, unlimited, notes };
}
