import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { hasAbility, isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { ButtonChevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { useNav } from "../../core/nav/nav";
import { Menu, type MenuEntry } from "../../ui/Menu";
import { useDomainChoice, useDomains } from "../../core/domain/domain";
import { useAllFolders } from "../useAllFolders";
import { DetectorsTab } from "./DetectorsTab";
import { Scope } from "./Scope";
import { soloOf, splitSolo } from "./solo";
import { SoloCard } from "./SoloCard";
import { BulkPlanDialog } from "./BulkPlanDialog";
import { bulk, changeCount, changeSent, resetChange, useBulk } from "./draft";
import { Members } from "./Members";
import { NO_CHANGE, planOf, type Change } from "./plan";
import { ArchiveTab, GeneralTab, VideoTab } from "./Tabs";
import { useMore } from "./useMore";
import { useSelected, useWorld } from "./useSelected";

const CAMERA_TABS = ["gen", "video", "arch", "det"] as const;

/** Карточка выборки: отмечено несколько объектов. */
export function SelectionPage({ fullScreen }: { fullScreen: ReactNode }) {
  const t = useT();
  const system = useSystem();
  const problemText = useProblemText();
  const selected = useSelected();
  const { units, items, offline, error } = selected;
  const taken = items.filter((i) => selected.targets.some((u) => u.uid === i.node.id));
  const [solo, edited] = splitSolo(taken);
  const targets = selected.targets.filter((u) => edited.some((i) => i.node.id === u.uid));
  const world = useWorld(offline);
  const { change, tab } = useBulk((s) => s);
  const domains = useDomains().data ?? [];
  const chosen = useDomainChoice();
  const [plan, setPlan] = useState<Change | null>(null);
  const folders = useAllFolders().groups;
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const more = useMore(selected, world, setPlan);
  const cameras = targets.length > 0 && targets.every((u) => isOf(system, u.kind, "vms.camera/1"));
  const open = cameras ? (CAMERA_TABS.find((x) => x === tab) ?? "gen") : "gen";
  const write = system.can("createOperation");
  const switchable = write && targets.some((u) => hasAbility(system, u.kind, "enable") && world.has(u, "enabled"));
  const foldered = targets.filter(world.inFolders);
  const lost = targets.filter((u) => offline.has(String(u.properties["serverId"])));
  const props = { units: targets, items: edited, world };
  const part = taken.length < items.length;
  const count = (n: number) => (part ? ` (${n})` : "");
  const switched = targets.filter((u) => hasAbility(system, u.kind, "enable") && world.has(u, "enabled")).length;
  const folderItems: MenuEntry[] = folders.flatMap(({ domain, folders: list }) => [
    { id: domain.uid, gap: true as const, label: domain.name },
    ...list.map((f) => ({ id: f.uid, label: f.name, onPick: () => setPlan({ ...NO_CHANGE, addTo: f.uid }) })),
  ]);
  const same = new Set(items.map((i) => i.kind)).size === 1 ? soloOf(items[0]?.node ?? {}) : null;
  const allCameras = items.length > 0 && items.every((i) => isOf(system, i.kind, "vms.camera/1"));
  const word = allCameras ? "camera" : same;
  const enable = (on: boolean) => setPlan({ ...NO_CHANGE, values: { enabled: on } });
  const asked = useBulk((b) => b.ask);
  const ready = asked !== null && units.length > 0;
  // Просьба из меню дерева: план открыт, пока она не выполнена
  const shownPlan = ready && asked !== "csv" ? { ...NO_CHANGE, values: { enabled: asked === "on" } } : plan;
  const closePlan = () => {
    bulk.setState({ ask: null });
    setPlan(null);
  };
  const csv = useEffectEvent(() => {
    bulk.setState({ ask: null });
    more.save();
  });
  useEffect(() => {
    if (ready && asked === "csv") csv();
  }, [ready, asked]);
  return (
    <>
      <div className="hd">
        <div className="cr">
          <button
            type="button"
            className="cr-link"
            onClick={() => domains[0] && go({ ...place, node: domains[0].uid, tab: "gen" })}
          >
            {domains.find((d) => d.uid === chosen)?.name ?? t("rail.allDomains")}
          </button>
          <span className="cr-sep">/</span>
          <span className="cr-cur">{t("bulk.crumb")}</span>
        </div>
        <div className="hd-act">
          <h1 className="hd-ti">
            <span className="hd-ic bk-hd-ic">
              <Icon name="square-check" />
            </span>
            {t(word ? `bulk.title.${word}` : "bulk.title", { n: units.length })}
          </h1>
          {switchable && (
            <>
              <Button small onClick={() => enable(true)}>
                {t("bulk.enable") + count(switched)}
              </Button>
              <Button small onClick={() => enable(false)}>
                {t("bulk.disable") + count(switched)}
              </Button>
            </>
          )}
          {foldered.length > 0 && (
            <Menu
              button={<Button small>{t("bulk.toFolder", { n: count(foldered.length) })}</Button>}
              items={folderItems}
            />
          )}
          {cameras && (
            <Button small title={t("bulk.toArchiveHint")} onClick={() => bulk.setState({ tab: "arch" })}>
              {t("bulk.toArchive")}
            </Button>
          )}
          <Menu
            button={
              <Button small>
                {t("common.more")}
                <ButtonChevron />
              </Button>
            }
            items={more.items}
          />
          {fullScreen}
        </div>
        {
          <div className="tabs">
            {(cameras ? CAMERA_TABS : (["gen"] as const)).map((id) => (
              <button
                key={id}
                type="button"
                className={id === open ? "tab on" : "tab"}
                onClick={() => bulk.setState({ tab: id })}
              >
                {t(cameras ? `bulk.tab.${id}` : "bulk.tab.any")}
              </button>
            ))}
          </div>
        }
      </div>
      <div className="sc">
        {error && <div className="nt err">{problemText(error)}</div>}
        <Scope items={items} taken={taken} />
        {lost.length > 0 && <div className="nt bk-warn">{t("bulk.lost", { n: lost.length })}</div>}
        {write &&
          targets.length > 0 &&
          (open === "video" ? (
            <VideoTab {...props} />
          ) : open === "arch" ? (
            <ArchiveTab {...props} />
          ) : open === "det" ? (
            <DetectorsTab {...props} />
          ) : (
            <GeneralTab {...props} />
          ))}
        {solo.length > 0 && open === "gen" && <SoloCard solo={solo} only={!edited.length} actions={more.actions} />}
        <Members items={items} units={units} />
      </div>
      {write && <Foot n={planOf(targets, change, world).targets.length} onPlan={() => setPlan(change)} />}
      {shownPlan && (
        <BulkPlanDialog
          units={targets}
          change={shownPlan}
          world={world}
          onClose={closePlan}
          onDone={() => {
            closePlan();
            if (shownPlan === change) changeSent();
          }}
        />
      )}
      {more.dialogs}
    </>
  );
}

function Foot({ n, onPlan }: { n: number; onPlan: () => void }) {
  const t = useT();
  const count = useBulk((s) => changeCount(s.change));
  return (
    <div className="main-actions bk-foot" id="bulkFoot">
      <span className="sub bk-foot-text">{count ? t("bulk.changed", { count, n }) : t("bulk.unchanged")}</span>
      <span className="tfoot-gap" />
      <Button small disabled={!count} onClick={resetChange}>
        {t("common.reset")}
      </Button>
      <Button small primary disabled={!count} onClick={onPlan}>
        {count ? t("card.showPlan", { n: count }) : t("bulk.showPlan")}
      </Button>
    </div>
  );
}
