import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { ApiError } from "../core/api/problem";
import { dropDraft, useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useText } from "../core/i18n/useText";
import { canDelete, isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { rememberTab, usualTab } from "../core/nav/usualTab";
import { unitQuery } from "../core/units/queries";
import { SchemaCard, schemaTabs } from "../form/SchemaCard";
import { asFields, entries } from "../form/schema";
import { useChildList } from "../form/useChildren";
import { useUnitSchema } from "../form/useUnitSchema";
import { usePageInvalid } from "../subsystem/openPage";
import { PageFailed } from "../subsystem/PageFailed";
import { usePage } from "../subsystem/usePage";
import { AddButton } from "../tree/AddButton";
import { UnitCopyButton } from "../tree/copy/UnitCopy";
import { canCopySettings } from "../tree/handKinds";
import { useTreeView } from "../tree/useTree";
import { StarButton, UnitMenu } from "../tree/UnitMenu";
import { openTask } from "../tree/unitTasks";
import { Button } from "../ui/Button";
import { CardError } from "./CardError";
import { Crumbs, SelectionCrumb, UpButton } from "./Crumbs";
import { cardFor } from "./cardFor";
import { CARDS } from "./cards";
import { FullScreenButton } from "./fullScreen";
import { AllParams, PageTab, useAllParams } from "./PageTab";
import { PlanDialog } from "./PlanDialog";
import { StatusNotes } from "./StatusNotes";
import { STORAGE_CARDS } from "./storages/StoragePlace";

// Своя страница заменяет вкладки вида; вкладки механизма остаются
const MECHANISM_TABS = new Set(["acc"]);

// Папка и том: вкладок нет, есть содержимое
const NO_TABS = ["core.folder/1", "vms.volume/1"];

/** Открытый объект: путь, вкладки, карточка, «Показать план». */
export function UnitPage({ uid }: { uid: string }) {
  const t = useT();
  const problemText = useProblemText();
  const unit = useQuery(unitQuery(uid));
  if (unit.data && !unit.error) return <UnitView key={uid} unit={unit.data} />;
  if (!unit.error) return <div className="sc" aria-busy="true" />;
  const gone = unit.error instanceof ApiError && unit.error.status === 404;
  return (
    <div className="sc">
      <div className="nt err" role="status">
        {gone ? t("card.gone") : t("card.unreadable", { reason: problemText(unit.error) })}
      </div>
    </div>
  );
}

function UnitView({ unit }: { unit: Unit }) {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const schema = useUnitSchema(unit);
  const page = usePage(unit);
  const ownCard = cardFor(system, unit, place.slice === "arch" ? STORAGE_CARDS : CARDS);
  const all = useAllParams(
    page.open || (ownCard !== null && entries(asFields(system.kinds.get(unit.kind)?.schema)).length > 0),
    unit.kind,
  );
  const card = all.on ? null : ownCard;
  const children = useChildList(card?.tabsByChildren ? unit.uid : null);
  const ownTabs = card
    ? card.tabs(unit, system, children).map(({ id, label }) => ({ id, label: t(label) }))
    : schema
      ? schemaTabs(schema).map(({ id, label }) => ({ id, label: text(label ?? undefined) || t("card.main") }))
      : [];
  const paged = page.open && !all.on;
  const tabs = paged
    ? [{ id: "gen", label: t("page.tab") }, ...(card ? ownTabs : []).filter((x) => MECHANISM_TABS.has(x.id))]
    : ownTabs;
  const usual = useUsualTab(unit);
  const tab =
    (place.node && place.tab === undefined
      ? usualTab(all.on ? `all:${unit.kind}` : unit.kind, tabs, usual)
      : (tabs.find((x) => x.id === (place.node ? place.tab : "gen")) ?? tabs[0])?.id) ?? "gen";
  const onPage = paged && tab === "gen";
  const Card = card?.Card;
  const HeadActions = card?.HeadActions;
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          <UpButton unit={unit} />
          <SelectionCrumb />
          <Crumbs unit={unit} />
          <AddButton unit={unit} />
          {HeadActions ? (
            <HeadActions unit={unit} />
          ) : (
            canCopySettings(system, unit.kind) && <UnitCopyButton unit={unit} />
          )}
          {isOf(system, unit.kind, "vms.detector/1") && canDelete(system, unit.kind) && (
            <Button small danger onClick={() => openTask({ do: "remove", ids: [unit.uid] })}>
              {t("card.remove")}
            </Button>
          )}
          <UnitMenu unit={unit} />
          <StarButton unit={unit} />
          <FullScreenButton />
        </div>
        {tabs.length > 0 && !NO_TABS.some((profile) => isOf(system, unit.kind, profile)) && (
          <div className="tabs">
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={id === tab ? "tab on" : "tab"}
                onClick={() => {
                  rememberTab(all.on ? `all:${unit.kind}` : unit.kind, { id, label });
                  go({ ...place, app: "hw", node: unit.uid, tab: id });
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="sc">
        <StatusNotes unit={unit} tab={tab} />
        {page.failed !== null && (
          <PageFailed
            what={t(card ? "page.failedCard" : "page.failedSchema")}
            reason={page.failed}
            onRetry={page.retry}
          />
        )}
        {page.open && (
          <PageTab key={page.key} unit={unit} hidden={!onPage} onFail={page.fail} onAll={() => all.set(true)} />
        )}
        {all.on && <AllParams unit={unit} onBack={() => all.set(false)} />}
        {!onPage && (
          <CardError key={`${unit.uid}|${tab}`}>
            {Card ? <Card unit={unit} tab={tab} /> : schema && <SchemaCard unit={unit} schema={schema} tab={tab} />}
          </CardError>
        )}
      </div>
      <CardFoot uid={unit.uid} />
    </>
  );
}

/** Вкладка, на которой срез открывает объект этого вида; «!» — важнее той, что выбирали. */
function useUsualTab({ kind }: Unit): string | undefined {
  const system = useSystem();
  const { slice, group } = useTreeView();
  const is = (profile: string) => isOf(system, kind, profile);
  if (slice === "det" && is("vms.camera/1")) return "!det";
  if (slice === "arch") return is("vms.archive/1") ? "!arch" : is("vms.camera/1") ? "!rec" : "!stor";
  if (is("core.domain/1") && group === "folder") return "flds";
  return undefined;
}

function CardFoot({ uid }: { uid: string }) {
  const t = useT();
  const all = useDrafts((s) => s.drafts);
  const steps = useDrafts((s) => s.steps);
  const invalid = usePageInvalid();
  const [open, setOpen] = useState(false);
  const own = (all[uid]?.edits.length ?? 0) + (steps[uid]?.length ?? 0);
  const total = Object.values(all).reduce((sum, d) => sum + d.edits.length, 0) + Object.values(steps).flat().length;
  if (!total) return null;
  return (
    <div className="main-actions bk-foot card-foot" id="cardFoot">
      <span className="sub bk-foot-text">
        {t("card.unapplied", { n: own })}
        {total > own && ` (${t("card.unappliedOther", { n: total - own })})`}
      </span>
      {invalid && <span className="sub">{t("page.invalid")}</span>}
      <span className="tfoot-gap" />
      {own > 0 && (
        <Button
          small
          onClick={() => {
            dropDraft(uid);
          }}
        >
          {t("common.reset")}
        </Button>
      )}
      <Button
        small
        primary
        disabled={invalid}
        onClick={() => {
          setOpen(true);
        }}
      >
        {t("card.showPlan", { n: total })}
      </Button>
      {open && (
        <PlanDialog
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
