import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { createAction } from "../../../core/api/action";
import { createUnits, runKindAction } from "../../../core/api/gen/contract";
import type { Unit, UnitsCreateRequest, UnitsCreateResult } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { isOf } from "../../../core/kinds/abilities";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNav } from "../../../core/nav/nav";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { checkSpec } from "../checkSpec";
import { str } from "../volume";
import { CheckStep, KindStep, SettingsStep, VolumeStep } from "./steps";
import { archiveKinds, useArchiveForm } from "./useArchiveForm";

/** «Создать хранилище…» на сервере или в домене. */
export function NewArchiveButton({ place }: { place: Unit }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!archiveKinds(useSystem()).length) return null;
  return (
    <>
      <Button small onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {t("anew.button")}
      </Button>
      {open && <NewArchive place={place} onClose={() => setOpen(false)} />}
    </>
  );
}

const STEPS = [
  { id: "kind", Step: KindStep },
  { id: "set", Step: SettingsStep },
  { id: "volume", Step: VolumeStep },
  { id: "check", Step: CheckStep },
] as const;

export function NewArchive({ place, onClose }: { place: Unit; onClose: () => void }) {
  const t = useT();
  const system = useSystem();
  const problemText = useProblemText();
  const client = useQueryClient();
  const go = useNav((s) => s.go);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [send] = useState(() => createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body)));
  const archive = useArchiveForm(place);
  const { form, spec, problem } = archive;
  const blockOf = (id: string) => (id === "kind" || id === "volume" ? problem[id] : null);
  const block = blockOf(STEPS[at]?.id ?? "");
  const canReach = (i: number) => STEPS.slice(0, i).every((s) => !blockOf(s.id));
  const last = at === STEPS.length - 1;
  const { Step } = STEPS[at] ?? STEPS[0];

  const create = async () => {
    setBusy(true);
    try {
      const { done, failed } = await send({ items: [archive.item()] });
      const refused = failed[0];
      if (refused) {
        const attach = refused.field?.endsWith("attachExisting");
        const mismatch = refused.params?.["reason"] === "storageMismatch";
        toast(attach ? t(mismatch ? "anew.attach.mismatch" : "anew.attach.gone") : problemText(refused));
        if (attach) archive.set({ volume: { ...form.volume, found: null } });
        return;
      }
      for (const key of ["tree", "units"]) void client.invalidateQueries({ queryKey: [key] });
      const units = done[0]?.units ?? [];
      const unformatted = units.some((u) => u.properties["state"] === "unfmt");
      toast(
        t(form.volume.source === "found" ? "anew.done.records" : unformatted ? "anew.done.unformatted" : "anew.done"),
      );
      onClose();
      const created = units.find((u) => isOf(system, u.kind, "vms.archive/1"));
      if (created) go({ app: "hw", node: created.uid, tab: "arch" }, { link: true });
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    setBusy(true);
    try {
      const [child] = archive.item().children;
      const { result } = await runKindAction(form.kind, "check", {
        params: {
          provider: archive.provider,
          volume: checkSpec(system, form.kind, { ...child?.properties, name: child?.name }),
        },
      });
      toast(
        result["ok"] === true
          ? t(spec.address === "bucket" ? "stor.checked.bucket" : "stor.checked.nas")
          : problemText({ code: str(result["code"]) }),
      );
    } catch (e) {
      toast(problemText(e));
    }
    setBusy(false);
  };

  return (
    <Dialog
      title={`${t("anew.title")} · ${place.name}`}
      wide
      className={`bbox-copy dc-box ${at ? "wz-m" : "wz-l"}`}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          {STEPS[at]?.id === "volume" && spec.check && system.can("runKindAction") && (
            <Button busy={busy} disabled={block !== null} onClick={() => void check()}>
              {t("stor.check.bucket")}
            </Button>
          )}
          <span className="tfoot-gap" />
          <span className="dc-sum">{block ? t(block) : archive.name}</span>
          {at > 0 && <Button onClick={() => setAt(at - 1)}>{t("common.back")}</Button>}
          <Button
            primary
            busy={last && busy}
            disabled={block !== null || (last && !canReach(at))}
            onClick={() => (last ? void create() : setAt(at + 1))}
          >
            {t(last ? "anew.create" : "anew.next")}
          </Button>
        </>
      }
    >
      <div className="dc-step">
        <div className="dc-steps">
          {STEPS.map(({ id }, i) => (
            <Fragment key={id}>
              {i > 0 && <span className="dc-st-sep" />}
              <button
                type="button"
                className={i === at ? "dc-st on" : "dc-st"}
                aria-current={i === at ? "step" : undefined}
                disabled={!canReach(i)}
                onClick={() => setAt(i)}
              >
                <span className="cp-step">{i + 1}</span>
                {t(`anew.step.${id}`)}
              </button>
            </Fragment>
          ))}
        </div>
        <div className="dc-body">
          <section className="cp-col">
            <div className="cp-scroll wz-scroll">
              <Step archive={archive} />
            </div>
          </section>
        </div>
      </div>
    </Dialog>
  );
}
