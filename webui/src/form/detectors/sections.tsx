import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listUnits } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { allPages } from "../../core/units/queries";
import { Button } from "../../ui/Button";
import { SIZED, type Settings } from "./family";
import { ClassChips, Help, isWhole, NumberRow, RangeRow, Section, sizeOf, SizeRows, SwitchRow } from "./rows";

type Props = { settings: Settings };

export function ClassSection({ settings: { family, values, has, set, locked } }: Props) {
  const t = useT();
  if ((family !== "linecross" && family !== "neural") || !has("classes")) return null;
  return (
    <Section title={t("det.classes")}>
      <ClassChips value={values["classes"]} disabled={locked} onChange={(v) => set("classes", v)} />
      <Help>{t("det.classes.help")}</Help>
    </Section>
  );
}

interface SizeProps extends Props {
  /** Рамки видны на кадре; нет — кадра нет */
  shown?: boolean;
  onShow?: (shown: boolean) => void;
}
export const hasSize = ({ family, has }: Settings) => SIZED.includes(family) && has("objectSize");
export function SizeSection({ settings, shown = false, onShow }: SizeProps) {
  const t = useT();
  const { values, set, locked } = settings;
  if (!hasSize(settings)) return null;
  return (
    <Section
      title={t("det.size")}
      after={
        onShow && (
          <Button
            small
            className={shown ? "dw-sec-b on" : "dw-sec-b"}
            aria-pressed={shown}
            onClick={() => onShow(!shown)}
          >
            {t(shown ? "det.size.hide" : "det.size.show")}
          </Button>
        )
      }
    >
      <div className="dw-f">
        <SizeRows
          size={sizeOf(values["objectSize"])}
          disabled={locked}
          onChange={(size) => set("objectSize", isWhole(size) ? undefined : size)}
        />
        <Help>{t("det.size.help")}</Help>
      </div>
    </Section>
  );
}

/** Архив и показ: что сервер записывает и что видит оператор. */
export function ArchiveSection({ settings: { family, values, has, set, locked, label } }: Props) {
  const t = useT();
  const go = useNav((s) => s.go);
  const { apps } = useSystem();
  if (!["motion", "tracker", "neural"].includes(family) || !has("recordTracks")) return null;
  const on = (name: string, byDefault: boolean) => (values[name] ?? byDefault) === true;
  const tracks = on("showTracks", false);
  const row = (
    name: "recordMask" | "recordTracks" | "showMask" | "showTracks" | "showTrackLifespan",
    byDefault: boolean,
  ) =>
    has(name) && (
      <SwitchRow
        label={label(name)}
        help={t(`det.arc.${name}`)}
        on={on(name, byDefault)}
        disabled={locked || (name === "showTrackLifespan" && !tracks)}
        onChange={(v) => {
          set(name, v, byDefault);
          // Без треков времени жизни не видно
          if (name === "showTracks" && !v) set("showTrackLifespan", false, false);
        }}
      />
    );
  return (
    <Section title={t("det.arc")}>
      <h5 className="dw-arc-h">{t("det.arc.record")}</h5>
      {family === "motion" && row("recordMask", true)}
      {row("recordTracks", true)}
      {!on("recordTracks", true) && (
        <div className="nt dw-arc-nt" role="status">
          {t("det.arc.noTracks")}
        </div>
      )}
      {apps.some((a) => a.id === "sys") && (
        <p className="sub dw-arc-keep">
          {t("det.arc.keep")}{" "}
          <button
            type="button"
            className="lk"
            onClick={() => go({ app: "sys", option: "keep.metaDays" }, { link: true })}
          >
            {t("det.arc.keepOpen")}
          </button>
        </p>
      )}
      <h5 className="dw-arc-h">{t("det.arc.show")}</h5>
      {family === "motion" && row("showMask", true)}
      {row("showTracks", false)}
      {row("showTrackLifespan", false)}
    </Section>
  );
}

/** Проверка по спискам лиц или номеров. */
export function ListSection({ settings: { family, values, has, set, locked, label, domainId } }: Props) {
  const t = useT();
  const { kinds } = useSystem();
  const [query, setQuery] = useState("");
  const kind = family === "lpr" ? "platelist" : "facelist";
  const suits = (family === "lpr" || family === "face") && has("checkLists") && kinds.has(kind);
  const on = values["checkLists"] === true;
  const read = useQuery({
    queryKey: ["lists", kind, domainId],
    enabled: suits && on,
    queryFn: () => allPages((page) => listUnits({ kind, limit: 1000, ...(domainId && { domainId }), ...page })),
  });
  if (!suits) return null;
  const lists = read.data ?? [];
  const chosen = Array.isArray(values["lists"]) ? values["lists"].map(String) : [];
  const some = chosen.length > 0;
  const put = (next: string[]) => set("lists", next.length ? next : undefined);
  const found = lists.filter((l) => l.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return (
    <Section title={t("det.lists")}>
      <SwitchRow
        label={label("checkLists")}
        help={t(`det.lists.help.${kind}`)}
        on={on}
        disabled={locked}
        onChange={(v) => {
          set("checkLists", v, false);
          if (!v) put([]);
        }}
      />
      {on && read.data && !lists.length && <p className="sub">{t("det.lists.none")}</p>}
      {on && lists.length > 0 && (
        <div className="dw-f" role="group" aria-label={t("det.lists.which")}>
          <label>{t("det.lists.which")}</label>
          <div className="dw-lst-mode">
            <label>
              <input type="radio" checked={!some} disabled={locked} onChange={() => put([])} />
              {t(`det.lists.all.${kind}`, { n: lists.length })}
            </label>
            <label>
              <input
                type="radio"
                checked={some}
                disabled={locked}
                onChange={() => put(lists.slice(0, 1).map((l) => l.uid))}
              />
              {t("det.lists.some")}
            </label>
          </div>
          {some && (
            <div className="dw-lst-box">
              {lists.length > 7 && (
                <div className="dw-lst-bar">
                  <input
                    type="text"
                    value={query}
                    placeholder={t("det.lists.search")}
                    aria-label={t("det.lists.search")}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <Button small onClick={() => put([...new Set([...chosen, ...found.map((l) => l.uid)])])}>
                    {t("det.lists.mark")}
                  </Button>
                  <Button small onClick={() => put(chosen.filter((id) => !found.some((l) => l.uid === id)))}>
                    {t("det.lists.unmark")}
                  </Button>
                </div>
              )}
              <div className="dw-lst-pick">
                {found.map(({ uid, name }) => (
                  <label key={uid}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(uid)}
                      disabled={locked}
                      onChange={(e) => put(e.target.checked ? [...chosen, uid] : chosen.filter((x) => x !== uid))}
                    />
                    <span>{name}</span>
                  </label>
                ))}
              </div>
              <p className="sub dw-lst-cnt">{t("det.lists.chosen", { n: chosen.length, total: lists.length })}</p>
            </div>
          )}
          <Help>{t(some ? "det.lists.someHelp" : "det.lists.allHelp")}</Help>
        </div>
      )}
    </Section>
  );
}

const EXAMPLES = ["det.meta.example1", "det.meta.example2", "det.meta.example3"] as const;
/** Мета-детектор: ищет на кадре то, что описали словами. */
export function MetaSections({ settings: { values, set, locked, label } }: Props) {
  const t = useT();
  const saved = Array.isArray(values["metaQueries"]) ? values["metaQueries"].map(String) : [];
  const count = saved.filter((q) => q.trim()).length;
  const num = (name: string, byDefault: number) => (typeof values[name] === "number" ? values[name] : byDefault);
  const search = values["metaSearch"] === true;
  const skip = values["metaSkipSimilar"] !== false;
  return (
    <>
      <Section title={t("det.meta.what")}>
        <p className="sub">{t("det.meta.lead")}</p>
        {EXAMPLES.map((example, i) => (
          <div className="mq-row" key={example}>
            <span className="mq-n">{i + 1}</span>
            <input
              type="text"
              maxLength={200}
              value={saved[i] ?? ""}
              placeholder={t(example)}
              aria-label={t("det.meta.query", { n: i + 1 })}
              disabled={locked}
              onChange={(e) => {
                const next = EXAMPLES.map((_, j) => (j === i ? e.target.value : (saved[j] ?? "")));
                // Пустые в конце не храним; пустая в середине держит место, пока её не заполнят
                set("metaQueries", next.slice(0, next.findLastIndex((q) => q !== "") + 1));
              }}
            />
          </div>
        ))}
        <p className="sub mq-cnt">{t("det.meta.count", { n: count })}</p>
        {!count && <div className="nt">{t("det.meta.none")}</div>}
        <details className="mq-tip">
          <summary>{t("det.meta.how")}</summary>
          <ol className="sub">
            <li>{t("det.meta.how1")}</li>
            <li>{t("det.meta.how2")}</li>
            <li>{t("det.meta.how3")}</li>
            <li>{t("det.meta.how4")}</li>
          </ol>
        </details>
      </Section>
      <Section title={t("det.conditions")}>
        <RangeRow
          label={label("metaThreshold")}
          help={t("det.meta.threshold")}
          unit="%"
          min={1}
          max={100}
          disabled={locked}
          value={num("metaThreshold", 20)}
          onChange={(v) => set("metaThreshold", v, 20)}
        />
        <NumberRow
          label={label("metaFrames")}
          help={t("det.meta.frames")}
          unit={t("det.frames")}
          min={10}
          max={100}
          disabled={locked}
          value={num("metaFrames", 15)}
          onChange={(v) => set("metaFrames", v, 15)}
        />
        <NumberRow
          label={t("det.meta.checks")}
          help={t("det.meta.fps")}
          unit={t("det.fps")}
          min={0.016}
          max={100}
          step={0.001}
          disabled={locked}
          value={num("metaFps", 1)}
          onChange={(v) => set("metaFps", v, 1)}
        />
      </Section>
      <Section title={t("det.meta.search")}>
        <SwitchRow
          label={label("metaSearch")}
          help={t("det.meta.searchHelp")}
          on={search}
          disabled={locked}
          onChange={(v) => set("metaSearch", v, false)}
        />
        <SwitchRow
          label={label("metaSkipSimilar")}
          help={t("det.meta.skipHelp")}
          on={skip}
          disabled={locked || !search}
          onChange={(v) => set("metaSkipSimilar", v, true)}
        />
        {search && skip && (
          <RangeRow
            label={label("metaDiff")}
            help={t("det.meta.diff")}
            unit="%"
            min={0}
            max={100}
            disabled={locked}
            value={num("metaDiff", 25)}
            onChange={(v) => set("metaDiff", v, 25)}
          />
        )}
      </Section>
    </>
  );
}
