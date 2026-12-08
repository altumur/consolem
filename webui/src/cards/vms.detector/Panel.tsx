import type { ReactNode } from "react";
import { useTypeText } from "../../form/detectors/useTypeText";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Conditions, hasSensitivity, IndoorCount } from "../../form/detectors/Conditions";
import type { Settings } from "../../form/detectors/family";
import { FineSection } from "../../form/detectors/FineSection";
import { Section } from "../../form/detectors/rows";
import { ArchiveSection, ClassSection, SizeSection } from "../../form/detectors/sections";
import { MetaSections } from "../../form/detectors/MetaSections";
import { ListSection } from "../../form/detectors/ListSection";
import type { Sub } from "../../form/detectors/shapes";
import type { Frame, Shape } from "../../form/detectors/useFrame";
import { ZoneSection } from "../../form/detectors/ZoneSection";
import { Switch } from "../../form/Field";
import { NameField } from "../../form/SchemaCard";
import { Placement } from "../../form/Placement";
import { entries, widgetOf, type FieldSchema } from "../../form/schema";
import { GroupFields, SchemaFields } from "../../form/SchemaFields";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { ClashNote, useClash } from "./Clash";
import { RulesTab, useDetectorRules } from "./RulesTab";
import { SubTab } from "./SubTab";
import type { Subs } from "./useDetector";

export type PanelTab = "det" | "sub" | "rules";
interface Props {
  unit: Unit;
  schema: FieldSchema;
  camera: Unit | null;
  settings: Settings;
  frame: Frame;
  /** Фигуры самого детектора */
  shapes: readonly Shape[];
  list: Subs;
  tab: PanelTab;
  sub: Sub | null;
  sizes: boolean;
  onSizes: (shown: boolean) => void;
  onTab: (tab: PanelTab, sub?: string | null) => void;
  onAll: () => void;
}
/** Столбец настроек. */
export function Panel(props: Props) {
  const { unit, schema, camera, settings, list, tab, onTab } = props;
  const t = useT();
  const { apps } = useSystem();
  const rules = useDetectorRules(unit, camera);
  const clash = useClash(unit, schema, camera);
  const tabs: { id: PanelTab; label: string; n?: number }[] = [{ id: "det", label: t("det.tab.det") }];
  if (list.kinds.length || list.subs.length) tabs.push({ id: "sub", label: t("det.tab.sub"), n: list.subs.length });
  if (apps.some((a) => a.id === "rules")) tabs.push({ id: "rules", label: t("rail.automation"), n: rules.length });
  return (
    <>
      <Head unit={unit} camera={camera} settings={settings} blocked={clash.blocked} />
      {clash.units.length > 0 && <ClashNote unit={unit} clash={clash} />}
      {tabs.length > 1 && (
        <div className="tabs dw-ptabs" role="tablist">
          {tabs.map(({ id, label, n }) => (
            <button
              key={id}
              type="button"
              role="tab"
              className={id === tab ? "tab on" : "tab"}
              aria-selected={id === tab}
              onClick={() => onTab(id)}
            >
              {label}
              {n !== undefined && <span className="dw-sec-n">{n}</span>}
            </button>
          ))}
        </div>
      )}
      {tab === "det" && <DetectorTab {...props} />}
      {tab === "sub" && <SubTab {...props} onOpen={(id) => onTab("sub", id)} />}
      {tab === "rules" && <RulesTab rules={rules} />}
    </>
  );
}

function Head({ unit, camera, settings, blocked }: Pick<Props, "unit" | "camera" | "settings"> & { blocked: boolean }) {
  const t = useT();
  const type = useTypeText()(unit);
  const edits = useDrafts((s) => s.drafts[unit.uid]?.edits.length ?? 0);
  const on = settings.values["enabled"] !== false;
  const observed = unit.status?.observed as { licenseExceeded?: boolean } | undefined;
  return (
    <section className="dw-sec dw-head">
      <div className="dw-name">
        <input type="text" value={unit.name} aria-label={t("card.name")} readOnly />
        <span id="detOn" hidden>
          {t("det.enabled")}
        </span>
        <Switch
          on={on}
          labelId="detOn"
          disabled={settings.locked}
          onChange={() => {
            if (!on && blocked) toast(t("det.clash.refuse"));
            else editUnit(unit, ["properties", "enabled"], !on);
          }}
        />
      </div>
      <p className="sub">
        {[
          (settings.family === "other" && settings.option?.name) || type,
          t(settings.builtin ? "det.onCamera" : "det.onServer"),
          camera?.name,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="dw-state">
        {observed?.licenseExceeded && (
          <div className="nt err" role="status">
            {t("det.noLicense")}
          </div>
        )}
        {edits ? (
          <span className="dw-dirty">{t("card.unapplied", { n: edits })}</span>
        ) : (
          <span className="sub">{t("det.works")}</span>
        )}
      </div>
    </section>
  );
}

function DetectorTab(props: Props) {
  const { unit, schema, settings, frame, shapes, sizes, onSizes, onAll } = props;
  const t = useT();
  const type = useTypeText()(unit);
  const { family } = settings;
  const all = (
    <section className="dw-sec dw-all">
      <div className="dw-all-t">
        <b>{t("det.all")}</b>
        <p className="sub">{t("det.all.about")}</p>
      </div>
      <Button small onClick={onAll}>
        <Icon name="list" />
        {t("det.all.open")}
      </Button>
    </section>
  );
  if (family === "other")
    return (
      <>
        <Fields
          {...props}
          title={t("det.params")}
          names={otherNames(settings)}
          after={<Placement unit={unit} schema={schema} editing only={settings.builtin ? "alarmKinds" : undefined} />}
        />
        {all}
      </>
    );
  const main = <Fields {...props} title={t("det.main")} names={mainNames(settings)} />;
  if (family === "meta")
    return (
      <>
        <MetaSections settings={settings} />
        {main}
        {all}
      </>
    );
  return (
    <>
      {family === "neural" && <Fields {...props} title={t("det.neuralNet")} names={["neuralNet"]} bare />}
      {family === "tracker" && <Fields {...props} title={t("det.neuralFilter")} names={["neuralFilter"]} bare />}
      <ClassSection settings={settings} />
      <ZoneSection settings={settings} frame={frame} shapes={shapes} />
      {family === "visitors" && <IndoorCount settings={settings} />}
      <SizeSection settings={settings} shown={sizes} onShow={onSizes} />
      <Conditions settings={settings} />
      <ListSection settings={settings} />
      {family === "face" && <Fields {...props} title={t("det.recognition")} names={["externalRecognizer"]} bare />}
      <ArchiveSection settings={settings} />
      {main}
      <FineSection settings={settings} frame={frame} title={t("det.fine", { type })} />
      {all}
    </>
  );
}

function mainNames(settings: Settings): string[] {
  const { builtin, option } = settings;
  const noSensitivity = hasSensitivity(settings) || (option !== null && option.sensitivityMin === null);
  return [...(builtin ? [] : ["detectorKind"]), ...(noSensitivity ? [] : ["sensitivity"])];
}
/** Остальное у вида без своей вкладки — в «Все параметры». */
const otherNames = (settings: Settings) => [
  ...mainNames(settings),
  ...(settings.builtin ? [] : ["analyticsKind", "stream", "serverId", "params"]),
];

interface FieldsProps {
  unit: Unit;
  schema: FieldSchema;
  settings: Settings;
  title: string;
  names: string[];
  /** Без имени и размещения */
  bare?: boolean;
  after?: ReactNode;
}
/** Раздел с полями по схеме. */
function Fields({ unit, schema, settings, title, names, bare = false, after }: FieldsProps) {
  const t = useT();
  const fields = entries(schema).filter(([name]) => names.includes(name));
  if (bare && !fields.length) return null;
  // Название группы уже стоит в заголовке раздела
  const group = bare ? fields.find(([, p]) => widgetOf(p) === "group") : undefined;
  return (
    <Section title={title}>
      <div className="g">
        {!bare && (
          <>
            <NameField unit={unit} />
            <label>
              {t("det.place")}
              <input
                type="text"
                readOnly
                disabled
                value={t(settings.builtin ? "det.place.camera" : "det.place.server")}
              />
            </label>
          </>
        )}
        {group ? (
          <GroupFields unit={unit} path={["properties", group[0]]} schema={group[1]} locked={settings.locked} />
        ) : (
          <SchemaFields unit={unit} schema={schema} fields={fields} locked={settings.locked} />
        )}
      </div>
      {after && <div style={{ marginBlockStart: 12 }}>{after}</div>}
    </Section>
  );
}
