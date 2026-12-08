import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { Commands } from "../form/Commands";
import { asFields } from "../form/schema";
import { KindNote } from "../form/SchemaCard";
import { StateCard } from "../form/StateCard";
import { UnitFrame } from "../subsystem/UnitFrame";
import { Button } from "../ui/Button";
import { RulesCard } from "./parts";

interface Props {
  unit: Unit;
  /** Открыта другая вкладка: рамка остаётся жить */
  hidden: boolean;
  onFail: (reason: string) => void;
  onAll: () => void;
}
/** «Настройка»: своя страница подсистемы, команды и состояние объекта. */
export function PageTab({ unit, hidden, onFail, onAll }: Props) {
  const { kinds } = useSystem();
  const kind = kinds.get(unit.kind);
  return (
    <>
      {!hidden && <KindNote unit={unit} kind={kind} />}
      <UnitFrame unit={unit} hidden={hidden} onFail={onFail} onAll={onAll} />
      {!hidden && kind && <Commands unit={unit} kind={kind} />}
      {!hidden && <StateCard unit={unit} schema={asFields(kind?.statusSchema)} />}
      {!hidden && IN_RULES.has(unit.kind) && <RulesCard unit={unit} />}
    </>
  );
}
const IN_RULES = new Set(["camera", "sensor", "relay", "acfa_sensor"]);

// Ключ общий с прежней консолью: у каких видов открывать сразу «Все параметры»
const KEY = "cfg.formAll";
function kindsWithAll(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** «Все параметры» объекта со своей страницей или карточкой: форма по схеме на том же черновике. */
export function useAllParams(exists: boolean, kind: string) {
  const t = useT();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const on = exists && (place.form === undefined ? kindsWithAll()[kind] === true : place.form === "all");
  const set = (all: boolean) => {
    localStorage.setItem(KEY, JSON.stringify({ ...kindsWithAll(), [kind]: all || undefined }));
    go({ ...place, tab: "gen", form: all ? "all" : "" });
  };
  const label = t(on ? "page.back" : "page.all");
  return { on, set, menu: exists ? [{ id: "all", label, onPick: () => set(!on) }] : [] };
}

export function AllParams({ unit, onBack }: { unit: Unit; onBack: () => void }) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  return (
    <div className="nt base-head">
      <span>{t("page.allNote", { kind: text(kinds.get(unit.kind)?.label) || unit.kind })}</span>
      <Button small onClick={onBack}>
        {t("page.back")}
      </Button>
    </div>
  );
}
