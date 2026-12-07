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
import { useUnitSchema } from "../form/useUnitSchema";
import { StarButton, UnitMenu } from "../tree/UnitMenu";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { CardError } from "./CardError";
import { cardFor } from "./cardFor";
import { CARDS } from "./cards";
import { FullScreenButton } from "./fullScreen";
import { PlanDialog } from "./PlanDialog";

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
  const card = cardFor(system, unit, CARDS);
  const tabs = card
    ? card.tabs(unit, system).map(({ id, label }) => ({ id, label: t(label) }))
    : schema
      ? schemaTabs(schema).map(({ id, label }) => ({ id, label: text(label ?? undefined) || t("card.main") }))
      : [];
  const tab = tabs.find((x) => x.id === place.tab)?.id ?? tabs[0]?.id ?? "gen";
  const Card = card?.Card;
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          <Crumbs unit={unit} />
          {canAddUnder(system, unit.kind) && (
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
          <UnitMenu unit={unit} />
          <StarButton unit={unit} />
          <FullScreenButton />
        </div>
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
      </div>
      <div className="sc">
        <CardError key={`${unit.uid}|${tab}`}>
          {Card ? <Card unit={unit} tab={tab} /> : schema && <SchemaCard unit={unit} schema={schema} tab={tab} />}
        </CardError>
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
  return (
    <nav className="cr hd-cr" aria-label={t("card.crumbs")}>
      {chain.map(({ id, name }) => (
        <span className="cr-it" key={id}>
          <button
            type="button"
            className="cr-link"
            onClick={() => {
              go({ ...place, app: "hw", node: id, tab: "gen" }, { link: true });
            }}
          >
            {name}
          </button>
          <span className="cr-sep">/</span>
        </span>
      ))}
      <span className="cr-it cr-last">
        <span className="cr-cur">{unit.name}</span>
      </span>
    </nav>
  );
}

function CardFoot({ uid }: { uid: string }) {
  const t = useT();
  const all = useDrafts((s) => s.drafts);
  const [open, setOpen] = useState(false);
  const own = all[uid]?.edits.length ?? 0;
  const total = Object.values(all).reduce((sum, d) => sum + d.edits.length, 0);
  if (!total) return null;
  return (
    <div className="main-actions bk-foot card-foot" id="cardFoot">
      <span className="sub bk-foot-text">
        {t("card.unapplied", { n: own })}
        {total > own && ` (${t("card.unappliedOther", { n: total - own })})`}
      </span>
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
