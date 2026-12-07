import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import { useNav } from "../../../core/nav/nav";
import { EditSections, type EditSection } from "../../../form/EditSections";
import type { FieldSchema } from "../../../form/schema";
import { useSchemaSections } from "../../../form/schemaSections";
import { CaptionEditor, captionsOf } from "../frame/CaptionEditor";
import { FisheyeCircle } from "../frame/FisheyeCircle";
import { MaskEditor, maskAreas } from "../frame/MaskEditor";
import { ModeLine } from "../ModeLine";
import { useCameraParts } from "../useChildren";
import { withAfter } from "../withAfter";
import { useStreamsSection } from "./useStreamsSection";

interface Props {
  unit: Unit;
  schema: FieldSchema;
}
const NONE: Unit[] = [];

/** Вкладка «Видео»: потоки, изображение, маска и надписи. */
export function VidTab({ unit, schema }: Props) {
  const t = useT();
  const go = useNav((s) => s.go);
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const parts = useCameraParts(unit.uid);
  const streams = parts?.streams ?? NONE;
  const streamsSection = useStreamsSection(unit, streams);
  const driver = useSchemaSections(unit, schema, "tab.camera.vid").map((s): EditSection =>
    s.id === "group.camera.panorama"
      ? withAfter(s, <FisheyeCircle unit={unit} schema={schema} streams={streams} />)
      : s,
  );
  if (!parts) return null;
  const items = [streamsSection, ...driver];
  if (schema.properties?.["privacyMasks"])
    items.push({
      id: "mask",
      title: t("cam.mask"),
      sum: t("cam.mask.sum", { n: maskAreas(shown(unit, draft, ["properties", "privacyMasks"])).length }),
      body: <MaskEditor unit={unit} schema={schema} />,
    });
  if (schema.properties?.["overlayTexts"])
    items.push({
      id: "text",
      title: t("cam.text"),
      sum: t("cam.text.sum", { n: captionsOf(shown(unit, draft, ["properties", "overlayTexts"])).length }),
      body: <CaptionEditor unit={unit} schema={schema} />,
    });
  return (
    <>
      {unit.properties["ptz"] === true && (
        <div className="nt ptz-to">
          {t("cam.vid.ptz")}{" "}
          <button
            type="button"
            className="lk"
            onClick={() => go({ app: "hw", node: unit.uid, tab: "ptz" }, { link: true })}
          >
            {t("cam.vid.openPtz")}
          </button>
        </div>
      )}
      <ModeLine unit={unit} schema={schema} tab="vid" />
      <EditSections unit={unit} page="camera.vid" items={items} />
    </>
  );
}
