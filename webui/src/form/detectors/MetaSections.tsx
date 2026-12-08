import { FormattedMessage } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { NumberRow, RangeRow, Section, SwitchRow } from "./rows";
import { type Props } from "./sections";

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
        <p className="sub mq-cnt">
          <FormattedMessage id="det.meta.count" values={{ n: count, b: (p) => <b>{p}</b> }} />
        </p>
        {!count && <div className="nt">{t("det.meta.none")}</div>}
        <details className="mq-tip">
          <summary>{t("det.meta.how")}</summary>
          <ol className="sub">
            <li>{t("det.meta.how1")}</li>
            <li>{t("det.meta.how2")}</li>
            <li>{t("det.meta.how3")}</li>
            <li>{t("det.meta.how4")}</li>
          </ol>
          <p className="sub">
            <FormattedMessage id="det.meta.howExample" values={{ i: (p) => <i>{p}</i> }} />
          </p>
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
          strict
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
          strict
          label={t("det.meta.checks")}
          help={t("det.meta.fps")}
          unit={t("det.meta.fpsUnit")}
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
        <div className={search ? "mq-sub" : "mq-sub off"}>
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
        </div>
      </Section>
    </>
  );
}
