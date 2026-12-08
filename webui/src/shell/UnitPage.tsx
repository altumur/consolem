import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getTreePaths } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { ApiError } from "../core/api/problem";
import { dropDraft, useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { unitQuery } from "../core/units/queries";
import { AddDialog, canAddUnder } from "../form/AddDialog";
import { SchemaCard, schemaTabs } from "../form/SchemaCard";
import { asFields, entries } from "../form/schema";
import { useChildList } from "../form/useChildren";
import { useUnitSchema } from "../form/useUnitSchema";
import { usePageInvalid } from "../subsystem/openPage";
import { PageFailed } from "../subsystem/PageFailed";
import { usePage } from "../subsystem/usePage";
import { StarButton, UnitMenu } from "../tree/UnitMenu";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Menu } from "../ui/Menu";
import { CardError } from "./CardError";
import { cardFor } from "./cardFor";
import { CARDS } from "./cards";
import { FullScreenButton } from "./fullScreen";
import { AllParams, PageTab, useAllParams } from "./PageTab";
import { PlanDialog } from "./PlanDialog";
import { StatusNotes } from "./StatusNotes";
import { STORAGE_CARDS } from "./storages/StoragePlace";

// Своя страница заменяет вкладки вида; вкладки механизма остаются
const MECHANISM_TABS = new Set(["acc"]);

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
  const [adding, setAdding] = useState(false);
  const schema = useUnitSchema(unit);
  const page = usePage(unit);
  const ownCard = cardFor(system, unit, place.slice === "arch" ? STORAGE_CARDS : CARDS);
  const all = useAllParams(
    page.open || (ownCard !== null && entries(asFields(system.kinds.get(unit.kind)?.schema)).length > 0),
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
  const tab = tabs.find((x) => x.id === place.tab)?.id ?? tabs[0]?.id ?? "gen";
  const onPage = paged && tab === "gen";
  const Card = card?.Card;
  const HeadActions = card?.HeadActions;
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          <Crumbs unit={unit} />
          {!card?.ownAdd && canAddUnder(system, unit.kind) && (
            <Button
              small
              onClick={() => {
                setAdding(true);
              }}
            >
              <Icon name="plus" />
              {t("card.add")}
            </Button>
          )}
          {HeadActions && <HeadActions unit={unit} />}
          <UnitMenu unit={unit} extra={all.menu} />
          <StarButton unit={unit} />
          <FullScreenButton />
        </div>
        {(!card || tabs.length > 1) && (
          <div className="tabs">
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={id === tab ? "tab on" : "tab"}
                onClick={() => {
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
      {adding && (
        <AddDialog
          parent={unit}
          onClose={() => {
            setAdding(false);
          }}
          onCreated={({ uid }) => {
            go({ ...place, app: "hw", node: uid, tab: "gen" }, { link: true });
          }}
        />
      )}
    </>
  );
}

/** Путь к объекту по раскладке папок, а без неё — по первой. */
function Crumbs({ unit }: { unit: Unit }) {
  const t = useT();
  const { layouts, can } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const layout = layouts[0]?.id ?? "";
  const path = useQuery({
    queryKey: ["path", layout, unit.uid],
    enabled: layout !== "" && can("getTreePaths"),
    staleTime: 60_000,
    queryFn: () => getTreePaths({ layout, ids: unit.uid }),
  });
  const chain = (path.data?.items[0]?.chains[0] ?? []).slice(0, -1);
  const open = (node: string) => go({ ...place, app: "hw", node, tab: "gen" }, { link: true });
  // Длинный путь: первый и последний шаг, середина — под «…»
  const hidden = chain.length > 2 ? chain.slice(1, -1) : [];
  const crumb = ({ id, name }: { id: string; name: string }) => (
    <span className="cr-it" key={id}>
      <button type="button" className="cr-link" onClick={() => open(id)}>
        {name}
      </button>
      <span className="cr-sep">/</span>
    </span>
  );
  return (
    <nav className="cr hd-cr" aria-label={t("card.crumbs")}>
      {chain.slice(0, 1).map(crumb)}
      {hidden.length > 0 && (
        <span className="cr-it cr-more">
          <Menu
            button={
              <button type="button" className="cr-link cr-dots" aria-label={t("card.crumbsMore")}>
                …
              </button>
            }
            items={hidden.map(({ id, name }) => ({ id, label: name, onPick: () => open(id) }))}
          />
          <span className="cr-sep">/</span>
        </span>
      )}
      {chain.slice(1).slice(-1).map(crumb)}
      <span className="cr-it cr-last" title={unit.name}>
        <span className="cr-cur">{unit.name}</span>
      </span>
    </nav>
  );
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
