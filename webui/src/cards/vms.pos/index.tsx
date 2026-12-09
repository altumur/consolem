import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import type { ProfileCard } from "../../core/kinds/card";
import { useNames } from "../../form/RefField";
import { useUnitSchema } from "../../form/useUnitSchema";
import { asOverlays } from "./area";
import { planText, withLabels } from "./labels";
import { asWords } from "./receiptText";
import { lazyPart } from "../../ui/lazyPart";

const ConnTab = lazyPart(async () => (await import("./ConnTab")).ConnTab);
const TitlesTab = lazyPart(async () => (await import("./TitlesTab")).TitlesTab);

/** Касса: откуда идут строки и как оператор видит их титрами. */
function PosCard({ unit, tab }: { unit: Unit; tab: string }) {
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  const Tab = tab === "overlay" ? TitlesTab : ConnTab;
  return <Tab key={unit.uid} unit={unit} schema={withLabels(schema)} />;
}

function PlanOverlays({ value }: { value: unknown }) {
  const t = useT();
  const list = asOverlays(value);
  const names = useNames(list.map((o) => o.cameraId));
  const percent = (v: number) => Math.round(v * 100);
  if (!list.length) return "—";
  return list
    .map(({ cameraId, area: { x, y, w, h } }) => {
      const name = names.get(cameraId) ?? cameraId;
      return t("pos.planArea", { name, x: percent(x), y: percent(y), w: percent(w), h: percent(h) });
    })
    .join("; ");
}
function PlanWords({ value }: { value: unknown }) {
  const t = useT();
  return (
    asWords(value)
      .map((w) =>
        [
          `${w.msg} ${w.color ?? ""}/${w.bgEnabled === false ? t("pos.plan.noBg") : (w.bg ?? "")}`,
          w.caseSensitive && t("pos.plan.case"),
          w.wholeLine && t("pos.plan.line"),
        ]
          .filter(Boolean)
          .join(", "),
      )
      .join("; ") || "—"
  );
}

export const posCard: ProfileCard = {
  for: "vms.pos/1",
  tabs: () => [
    { id: "gen", label: "pos.tab.gen" },
    { id: "overlay", label: "pos.tab.overlay" },
  ],
  Card: PosCard,
  planValues: { overlays: PlanOverlays, words: PlanWords },
  planWords: { overlayFontHeight: (v) => (typeof v === "number" ? `${Math.round(v * 100)} %` : "—") },
  planNames: {
    ip: "pos.address",
    overlays: "pos.plan.overlays",
    overlayFont: "pos.plan.font",
    overlayFontSize: "pos.plan.fontSize",
    overlayFontHeight: "pos.plan.fontHeight",
    overlayFontStyle: "pos.plan.fontStyle",
    overlayColor: "pos.plan.color",
    overlayBg: "pos.plan.bg",
    overlayBgTransparency: "pos.plan.bgClear",
  },
  planText: ([, name = ""], kind) => planText(name, kind?.schema),
};
