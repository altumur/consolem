import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { SIZED, type Settings } from "./family";
import { ClassChips, Help, isWhole, Section, sizeOf, SizeRows, SwitchRow } from "./rows";

export type Props = { settings: Settings };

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
