import { useNav } from "../core/nav/nav";
import { useSystem } from "../core/kinds/SystemProvider";
import { Rail } from "./Rail";

export function Console() {
  const { apps } = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  // Необъявленный раздел не открывается ни одним путём
  const current = apps.some((a) => a.id === place.app) ? place.app : (apps[0]?.id ?? "");
  return (
    <div className="app">
      <div className="ws one">
        <Rail
          apps={apps}
          current={current}
          onOpen={(app) => {
            go({ app });
          }}
        />
        <main id="main" />
      </div>
    </div>
  );
}
