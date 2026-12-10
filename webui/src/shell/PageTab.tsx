import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { Commands } from "../form/Commands";
import { keepAll, showsAll } from "../form/allParams";
import { useBeyondProfile } from "../form/beyondProfile";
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

/** «Все параметры» объекта со своей страницей или карточкой: форма по схеме на том же черновике. */
export function useAllParams(exists: boolean, kind: string) {
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const set = (all: boolean) => {
    keepAll(kind, all);
    go({ ...place, tab: "gen", form: all ? "all" : "" });
  };
  return { on: exists && showsAll(place.form, kind), set };
}

export function AllParams({
  unit,
  first,
  base,
  onBack,
}: {
  unit: Unit;
  /** Первая вкладка: что это за форма */
  first: boolean;
  /** Своя карточка вида: свойства сверх профиля отмечены */
  base: boolean;
  onBack: () => void;
}) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const beyond = useBeyondProfile(unit.kind);
  const note = [
    t("page.allNote", { kind: text(kinds.get(unit.kind)?.label) || unit.kind }),
    first && t("page.allSheet"),
    first && base && beyond.size > 0 && t("page.allBeyond"),
  ];
  return (
    <div className="nt base-head">
      <span>{note.filter(Boolean).join(" ")}</span>
      <Button small onClick={onBack}>
        {t("page.back")}
      </Button>
    </div>
  );
}
