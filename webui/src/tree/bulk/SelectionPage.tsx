import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { hasAbility, isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { editWizard, openDetectorWizard } from "../../form/detectors/wizard/draft";
import { takesDetectors } from "../../form/detectors/wizard/usePlan";
import { Button } from "../../ui/Button";
import { ButtonChevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { Menu } from "../../ui/Menu";
import { Facets } from "../contents/Facets";
import { FolderDialog } from "../FolderDialog";
import { BulkPlanDialog } from "./BulkPlanDialog";
import { bulk, changeCount, resetChange, useBulk } from "./draft";
import { Members } from "./Members";
import { NO_CHANGE, planOf, type Change } from "./plan";
import { ArchiveTab, GeneralTab, VideoTab } from "./Tabs";
import { useMore } from "./useMore";
import { useSelected, useWorld } from "./useSelected";

const CAMERA_TABS = ["gen", "video", "arch"] as const;

/** Карточка выборки: отмечено несколько объектов. */
export function SelectionPage({ fullScreen }: { fullScreen: ReactNode }) {
  const t = useT();
  const system = useSystem();
  const problemText = useProblemText();
  const selected = useSelected();
  const { units, items, targets, offline, error } = selected;
  const world = useWorld(offline);
  const { change, scope, tab } = useBulk((s) => s);
  const [plan, setPlan] = useState<Change | null>(null);
  const [foldering, setFoldering] = useState(false);
  const more = useMore(selected, world, setPlan);
  const cameras = targets.length > 0 && targets.every((u) => isOf(system, u.kind, "vms.camera/1"));
  const open = cameras ? (CAMERA_TABS.find((x) => x === tab) ?? "gen") : "gen";
  const uids = targets.map((u) => u.uid);
  const write = system.can("createOperation");
  const switchable = write && targets.some((u) => hasAbility(system, u.kind, "enable") && world.has(u, "enabled"));
  const foldered = targets.filter(world.inFolders);
  const lost = targets.filter((u) => offline.has(String(u.properties["serverId"])));
  const props = { units: targets, items: items.filter((i) => uids.includes(i.node.id)), world };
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
  const detect = () => {
    openDetectorWizard(null);
    editWizard(() => ({ cameras: uids }));
  };
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          <h1 className="hd-ti" style={{ marginInlineEnd: "auto" }}>
            <span className="hd-ic bk-hd-ic">
              <Icon name="square-check" />
            </span>
            {t("bulk.title", { n: units.length })}
          </h1>
          {switchable && (
            <>
              <Button small onClick={() => enable(true)}>
                {t("bulk.enable")}
              </Button>
              <Button small onClick={() => enable(false)}>
                {t("bulk.disable")}
              </Button>
            </>
          )}
          {foldered.length > 0 && (
            <Button small onClick={() => setFoldering(true)}>
              {t("bulk.toFolder")}
            </Button>
          )}
          {write && cameras && targets.every((u) => takesDetectors(system, u.kind)) && (
            <Button small onClick={detect}>
              {t("tree.menu.addDetectors")}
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
        {cameras && (
          <div className="tabs">
            {CAMERA_TABS.map((id) => (
              <button
                key={id}
                type="button"
                className={id === open ? "tab on" : "tab"}
                onClick={() => bulk.setState({ tab: id })}
              >
                {t(`bulk.tab.${id}`)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="sc">
        {error && <div className="nt err">{problemText(error)}</div>}
        <Facets
          items={items}
          shown={targets.length}
          filter={scope}
          more={false}
          words="bulk"
          onChange={(next) => bulk.setState({ scope: next })}
        />
        {lost.length > 0 && <div className="nt bk-warn">{t("bulk.lost", { n: lost.length })}</div>}
        {write &&
          targets.length > 0 &&
          (open === "video" ? (
            <VideoTab {...props} />
          ) : open === "arch" ? (
            <ArchiveTab {...props} />
          ) : (
            <GeneralTab {...props} />
          ))}
        <Members items={items} />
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
            if (shownPlan === change) resetChange();
          }}
        />
      )}
      {foldering && (
        <FolderDialog task={{ ids: foldered.map((u) => u.uid), how: "add" }} onClose={() => setFoldering(false)} />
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
      {count > 0 && (
        <Button small onClick={resetChange}>
          {t("common.reset")}
        </Button>
      )}
      <Button small primary disabled={!count} onClick={onPlan}>
        {t("card.showPlan", { n: count })}
      </Button>
    </div>
  );
}
