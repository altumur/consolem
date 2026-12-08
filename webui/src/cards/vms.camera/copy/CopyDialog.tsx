import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { isOf } from "../../../core/kinds/abilities";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { allUnits } from "../../../core/units/lists";
import { unitQuery } from "../../../core/units/queries";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { toast } from "../../../ui/toasts";
import { useChildList } from "../useChildren";
import { changeOf, type Change, type Group } from "./copy";
import { CopyPlan } from "./CopyPlan";
import { CopyDetectors, CopyWhat } from "./CopyWhat";
import { Recipients } from "./Recipients";

const NONE: readonly Group[] = [];
/** Кнопка в шапке камеры. groups — что отмечено сразу. */
export function CopyButton({ unit, groups = NONE }: { unit: Unit; groups?: readonly Group[] }) {
  const t = useT();
  const { can } = useSystem();
  const [open, setOpen] = useState(false);
  if (!can("createOperation") || !can("listUnits")) return null;
  return (
    <>
      <Button small title={t("copy.hint")} onClick={() => setOpen(true)}>
        {t("copy.open")}…
      </Button>
      {open && <CopyDialog source={unit} first={groups} onClose={() => setOpen(false)} />}
    </>
  );
}

interface DialogProps {
  source: Unit;
  first: readonly Group[];
  onClose: () => void;
}
/** «Применить к другим»: настроил одну камеру — повторил на остальных. */
function CopyDialog({ source, first, onClose }: DialogProps) {
  const t = useT();
  const system = useSystem();
  const problemText = useProblemText();
  const [groups, setGroups] = useState<ReadonlySet<Group>>(new Set(first));
  const [detectors, setDetectors] = useState<Unit[]>([]);
  const [picked, setPicked] = useState<ReadonlyMap<string, Unit>>(new Map());
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Change[] | null>(null);
  const own = useChildList(source.uid).filter((c) => isOf(system, c.kind, "vms.detector/1"));
  const { archiveId } = source.properties;
  const main = typeof archiveId === "string" ? archiveId : "";
  const archive = useQuery({ ...unitQuery(main), enabled: main !== "" }).data;
  const choice = { source, archive, groups, detectors };
  const what = groups.size + detectors.length;

  const prepare = async () => {
    setBusy(true);
    try {
      const has = detectors.length ? await detectorsOf([...picked.values()]) : [];
      const changes = [...picked.values()].map((to) =>
        changeOf(
          choice,
          to,
          has.filter((d) => d.parentId === to.uid),
        ),
      );
      if (changes.some((c) => c.items.length)) setPlan(changes);
      else toast(t(changes.some((c) => c.missed.length) ? "copy.unfit" : "copy.same"));
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  if (plan) return <CopyPlan source={source} changes={plan} onBack={() => setPlan(null)} onClose={onClose} />;
  return (
    <Dialog
      className="bbox-wide bbox-copy"
      title={t("copy.title", { name: source.name })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <span className="tfoot-gap" />
          <Button
            primary
            busy={busy}
            disabled={!picked.size || !what}
            title={what ? undefined : t("copy.pickWhat")}
            onClick={() => void prepare()}
          >
            {t("card.showPlan", { n: picked.size })}
          </Button>
        </>
      }
    >
      <div className={own.length ? "cp-wrap cp-3" : "cp-wrap"}>
        <CopyWhat source={source} archive={archive} value={groups} onChange={setGroups} />
        {own.length > 0 && <CopyDetectors all={own} value={detectors} onChange={setDetectors} />}
        <Recipients step={own.length ? 3 : 2} choice={choice} value={picked} onChange={setPicked} />
      </div>
    </Dialog>
  );
}

/** Детекторы камер. Все детекторы системы ради них не читаем. */
async function detectorsOf(cameras: readonly Unit[]): Promise<Unit[]> {
  const lists = cameras
    .filter((c) => c.hasChildren !== false)
    .map((c) => allUnits({ parentId: c.uid, implements: "vms.detector/1" }));
  return (await Promise.all(lists)).flat();
}
