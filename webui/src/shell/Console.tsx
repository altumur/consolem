import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { drafts } from "../core/draft/drafts";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { listUnits } from "../core/api/gen/contract";
import { Tree } from "../tree/Tree";
import { Toasts } from "../ui/Toasts";
import { Header } from "./Header";
import { Rail } from "./Rail";
import { UnitPage } from "./UnitPage";

export function Console() {
  const { apps } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const [railShown, setRailShown] = useState(true);
  useLeaveWarning();
  // Необъявленный раздел не открывается ни одним путём
  const current = apps.some((a) => a.id === place.app) ? place.app : (apps[0]?.id ?? "");
  const hardware = current === "hw";
  return (
    <div className="app">
      <div className={["ws", !hardware && "one", !railShown && "norail"].filter(Boolean).join(" ")} id="ws">
        <Rail
          apps={apps}
          current={current}
          onOpen={(app) => {
            go({ app });
          }}
        />
        {hardware && <Tree />}
        {hardware && <div className="rsz" />}
        <Header
          railShown={railShown}
          onRail={() => {
            setRailShown(!railShown);
          }}
        />
        <main id="main">{hardware && <Hardware uid={place.node} />}</main>
      </div>
      <Toasts />
    </div>
  );
}

/** Без открытого объекта открыт первый домен, как в дереве. */
function Hardware({ uid }: { uid: string | undefined }) {
  const roots = useQuery({
    queryKey: ["domains"],
    enabled: uid === undefined,
    queryFn: async () => (await listUnits({ implements: "core.domain/1" })).items,
  });
  const first = roots.data?.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))[0]?.uid;
  const open = uid ?? first;
  return open === undefined ? null : <UnitPage uid={open} />;
}

/** Закрывают вкладку с непримененными правками — браузер спросит. */
function useLeaveWarning() {
  useEffect(() => {
    const ask = (e: BeforeUnloadEvent) => {
      if (Object.keys(drafts.getState().drafts).length) e.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => {
      window.removeEventListener("beforeunload", ask);
    };
  }, []);
}
