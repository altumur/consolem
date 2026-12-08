import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { nav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { ButtonChevron } from "../../ui/Chevron";
import { Menu } from "../../ui/Menu";
import { MenuLabel } from "./RuleRow";

interface Props {
  /** В правиле ошибка */
  broken: boolean;
  onTest: () => void;
  onDelete: () => void;
}
/** Кнопки нового правила: те же, что у сохранённого. Запускать, приглушать и копировать ещё нечего. */
export function NewActions({ broken, onTest, onDelete }: Props) {
  const t = useT();
  const { can } = useSystem();
  const item = (id: string, label: string, onPick?: () => void) => ({
    id,
    label: <MenuLabel>{label}</MenuLabel>,
    disabled: !onPick,
    onPick: onPick ?? (() => undefined),
  });
  return (
    <>
      {can("testRule") && (
        <Button small title={t(broken ? "rules.why.test" : "rules.test.hint")} disabled={broken} onClick={onTest}>
          {t("rules.test")}
        </Button>
      )}
      {can("runRule") && (
        <Button small disabled title={t(broken ? "rules.why.run" : "rules.why.off")}>
          {t("rules.run")}
        </Button>
      )}
      <Menu
        align="end"
        items={[
          item("mute", t("rules.mute")),
          item("copy", t("rules.duplicate")),
          { id: "gap", gap: true as const },
          item("delete", t("rules.delete"), () => nav.setState({ held: onDelete })),
        ]}
        button={
          <button type="button" className="btn s">
            {t("common.more")}
            <ButtonChevron />
          </button>
        }
      />
    </>
  );
}
