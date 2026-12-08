import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Dock } from "../assistant/Dock";
import { useRoom } from "../assistant/useRoom";
import { useDomainChoice, useDomains } from "../core/domain/domain";
import { useT } from "../core/i18n/I18n";
import { leaveGuards } from "../core/draft/leave";
import { learning } from "../core/learn/mode";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { groupPlace } from "../core/units/group";
import { AddWizard } from "../form/add/AddWizard";
import { DetectorWizard } from "../form/detectors/wizard/DetectorWizard";
import { LearnLinks } from "../sections/learn/LearnLinks";
import { RulePreview, SchedulePreview } from "../sections/rules/RulePreview";
import { SectionPage } from "../subsystem/SectionPage";
import { AddServers } from "../tree/servers/AddServers";
import { SessionClosed } from "../tree/servers/SessionClosed";
import { SelectionPage } from "../tree/bulk/SelectionPage";
import { DetectorsPage } from "../tree/detectors/DetectorsPage";
import { useDetectorScope } from "../tree/detectors/useDetectorScope";
import { useSelectionShown } from "../tree/selection";
import { Tree } from "../tree/Tree";
import { LongSelects } from "../ui/LongSelect";
import { Splitter } from "../ui/Splitter";
import { Toasts } from "../ui/Toasts";
import { DeleteToasts } from "./DeleteToasts";
import { DomainSwitch } from "./DomainSwitch";
import { GroupPage } from "./GroupPage";
import { GlobalSearch } from "./GlobalSearch";
import { Header } from "./Header";
import { asideWidth } from "./asideWidth";
import { ConnectionNotes } from "./ConnectionNotes";
import { FullScreenButton, useFullScreen } from "./fullScreen";
import { LearnBar } from "./LearnBar";
import { PlanDialog } from "./PlanDialog";
import { Rail } from "./Rail";
import { SECTIONS } from "./sections";
import { Unavailable } from "./Unavailable";
import { UserMenu } from "./UserMenu";
import { UnitPage } from "./UnitPage";

export function Console() {
  const { apps } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const t = useT();
  const [aside, setAside] = useState(asideWidth.read);
  const [railShown, setRailShown] = useState(true);
  const full = useFullScreen();
  const main = useRef<HTMLElement>(null);
  const narrowed = useRoom(main);
  const [plan, setPlan] = useState(false);
  useLeaveWarning();
  // Необъявленный раздел не открывается ни одним путём
  const current = apps.some((a) => a.id === place.app) ? place.app : (apps[0]?.id ?? "");
  const hardware = current === "hw";
  const section = SECTIONS[current];
  const pageApp = current.startsWith("sec:") ? apps.find((a) => a.id === current) : undefined;
  const hasAside = hardware || !!section?.Aside;
  return (
    <div className={learning ? "app tour-on" : "app"}>
      {learning && <LearnBar />}
      <div
        className={[
          "ws",
          !hasAside && "one",
          !railShown && "norail",
          full && hardware && "full",
          narrowed && "asst-side",
        ]
          .filter(Boolean)
          .join(" ")}
        id="ws"
        style={{ "--aw": `${aside}px` } as CSSProperties}
      >
        <Rail
          apps={apps}
          current={current}
          domain={<DomainSwitch />}
          user={<UserMenu />}
          onOpen={(app) => {
            go({ app });
          }}
        />
        {hardware ? <Tree note={<Unavailable />} /> : section?.Aside && <section.Aside />}
        {hasAside && (
          <Splitter
            label={t("tree.width")}
            min={asideWidth.min}
            onWidth={setAside}
            onDone={() => {
              asideWidth.save(aside);
            }}
          />
        )}
        <Header
          search={section?.Search ? <section.Search common={<GlobalSearch />} /> : <GlobalSearch />}
          railShown={railShown}
          onRail={() => {
            setRailShown(!railShown);
          }}
        />
        <main id="main" ref={main}>
          {hardware ? <Hardware uid={place.node} /> : section && <section.Main key={current} />}
          {pageApp && <SectionPage key={current} app={pageApp} />}
        </main>
      </div>
      <Dock rules={RULE_PARTS} onPlan={() => setPlan(true)} />
      {plan && <PlanDialog onClose={() => setPlan(false)} />}
      <SessionClosed />
      <DetectorWizard />
      <AddWizard />
      <AddServers />
      {apps.map(({ id }) => {
        const Background = SECTIONS[id]?.Background;
        return Background && <Background key={id} />;
      })}
      <ConnectionNotes />
      <LongSelects />
      <Toasts>
        <DeleteToasts />
      </Toasts>
    </div>
  );
}

const RULE_PARTS = { Rule: RulePreview, Schedule: SchedulePreview, Learn: LearnLinks };

/** Без открытого объекта открыт первый домен, как в дереве. */
function Hardware({ uid }: { uid: string | undefined }) {
  const domains = useDomains();
  const domain = useDomainChoice();
  const open = uid ?? domain ?? domains.data?.[0]?.uid;
  const selecting = useSelectionShown();
  const detectors = useDetectorScope(open);
  if (selecting) return <SelectionPage fullScreen={<FullScreenButton />} />;
  if (detectors) return <DetectorsPage key={open} scope={detectors} fullScreen={<FullScreenButton />} />;
  if (open === undefined) return null;
  const group = groupPlace(open);
  return group ? <GroupPage key={open} group={group} /> : <UnitPage uid={open} />;
}

/** Закрывают вкладку с непримененными правками — браузер спросит. */
function useLeaveWarning() {
  useEffect(() => {
    if (learning) return;
    const ask = (e: BeforeUnloadEvent) => {
      if ([...leaveGuards].some((isDirty) => isDirty())) e.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => {
      window.removeEventListener("beforeunload", ask);
    };
  }, []);
}
