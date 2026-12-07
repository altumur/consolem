import { openSectionSetupUi } from "../core/api/gen/contract";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import type { App } from "../core/kinds/system";
import { Frame } from "./Frame";
import { PageFailed } from "./PageFailed";
import { useLoad } from "./usePage";

/** Своя страница раздела рельса: на всю ширину, без объекта и черновика. */
export function SectionPage({ app }: { app: App }) {
  const t = useT();
  const text = useText();
  const load = useLoad();
  const section = app.id.slice("sec:".length);
  const label = text(app.label) || section;
  return (
    <>
      <div className="hd">
        <div className="hd-act">
          <h1 className="hd-ti">{label}</h1>
        </div>
      </div>
      <div className="sc">
        {load.failed === null ? (
          <Frame
            key={load.key}
            owner={{ uid: null, section, label }}
            open={() => openSectionSetupUi(section)}
            origin={app.origin}
            loading={t("page.loadingSection")}
            onFail={load.fail}
          />
        ) : (
          <PageFailed what={t("page.failedSection")} reason={load.failed} onRetry={load.retry} />
        )}
      </div>
    </>
  );
}
