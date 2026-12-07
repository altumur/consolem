import { useState } from "react";
import { createAction } from "../../../core/api/action";
import { runUnitAction } from "../../../core/api/gen/contract";
import type { Operation, Unit, UnitActionRequest, UnitActionResult } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import type { MessageKey } from "../../../core/i18n/languages";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { Menu } from "../../../ui/Menu";
import { toast } from "../../../ui/toasts";
import type { SendMode } from "../sendMode";
import { ConfigDialog } from "./ConfigDialog";
import { readReported, type Reported } from "./configRows";

/** Команды камеры: обе только читают. */
const COMMANDS = {
  defaults: "cam.cfg.reset",
  readConfig: "cam.cfg.load",
} as const satisfies Record<string, MessageKey>;
export type Command = keyof typeof COMMANDS;

/** «Сбросить к умолчаниям модели» и «Загрузить настройки с устройства». */
export function DeviceMenu({ unit, mode }: { unit: Unit; mode: SendMode }) {
  const t = useT();
  const problemText = useProblemText();
  const { kinds, can } = useSystem();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const [open, setOpen] = useState<{ command: Command; reported: Reported } | null>(null);
  const known = (kinds.get(unit.kind)?.actions ?? []).map((a) => a.id);
  const commands = (["defaults", "readConfig"] as const).filter((c) => known.includes(c));
  if (!can("runUnitAction") || !can("patchUnit") || !commands.length) return null;

  const whyNot = (command: Command): MessageKey | null => {
    if (unit.status?.link === "offline" || unit.properties["enabled"] === false) return "cam.cfg.offline";
    if (mode.recorder && mode.late) return "cam.cfg.recorderLate";
    if (command === "readConfig") return mode.on ? null : "cam.cfg.already";
    if (!shown(unit, draft, ["properties", "model"])) return "cam.cfg.noModel";
    return mode.recorder && !mode.on ? "cam.cfg.recorderOff" : null;
  };
  const ask = async (command: Command) => {
    const why = whyNot(command);
    if (why) {
      toast(t(why));
      return;
    }
    const run = createAction<UnitActionRequest, UnitActionResult | Operation>((body) =>
      runUnitAction(unit.uid, command, body),
    );
    try {
      const answer = await run({ params: {} });
      setOpen({ command, reported: readReported("result" in answer ? answer.result : {}) });
    } catch (e) {
      toast(`${t(COMMANDS[command])}: ${problemText(e)}`);
    }
  };
  return (
    <>
      <Menu
        button={
          <Button small aria-label={t("common.more")}>
            <Icon name="ellipsis-vertical" />
          </Button>
        }
        items={commands.map((c) => ({ id: c, label: t(COMMANDS[c]), onPick: () => void ask(c) }))}
      />
      {open && <ConfigDialog unit={unit} mode={mode} {...open} onClose={() => setOpen(null)} />}
    </>
  );
}
