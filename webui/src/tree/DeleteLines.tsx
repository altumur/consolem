import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { isOf } from "../core/kinds/abilities";
import { hasProfile } from "../core/kinds/system";
import { useSystem } from "../core/kinds/SystemProvider";
import { rulesQuery } from "../core/rules";
import { unitsQuery } from "../core/units/lists";

interface Props {
  units: readonly Unit[];
  /** Правок черновика, которые пропадут */
  lost: number;
  /** Отмечены, но не удаляются */
  skipped: number;
}
/** Что пропадёт вместе с удалёнными. */
export function DeleteLines({ units, lost, skipped }: Props) {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const { data: all = [] } = useQuery({
    ...unitsQuery({ implements: "vms.detector/1" }),
    enabled: hasProfile(system.kinds, "vms.detector/1"),
  });
  const { data: rules = [] } = useQuery({ ...rulesQuery, enabled: system.can("listRules") });
  const of = (profile: string) => units.filter((u) => isOf(system, u.kind, profile));
  const cameras = of("vms.camera/1");
  const uids = new Set(units.map((u) => u.uid));
  const inside = all.filter((d) => uids.has(d.parentId ?? "")).map((d) => d.uid);
  const [first] = units;
  const one = units.length === 1 ? first : undefined;
  // Правило ломает только явная ссылка: область, куда объект входит сам, остаётся
  const broken = rules
    .filter((r) => {
      const said = JSON.stringify(r);
      return [...uids, ...inside].some((uid) => said.includes(uid));
    })
    .map((r) => `«${r.name}»`);
  const folders = new Set(units.flatMap((u) => u.folders ?? [])).size;
  const count = {
    detectors: cameras.length ? inside.length : 0,
    ownDetectors: one ? 0 : of("vms.detector/1").length,
    folders: one ? 0 : of("core.folder/1").length,
    archives: of("vms.archive/1").length,
    volumes: one ? 0 : of("vms.volume/1").length,
  };
  const rec = cameras.filter(({ properties: p }) => p["archiveId"] && (p["recordMode"] ?? "none") !== "none").length;
  const lines = [
    one
      ? t("delete.one", { kind: text(system.kinds.get(one.kind)?.label) || one.kind, name: one.name })
      : t("delete.count", { n: units.length }),
    cameras.length > 0 && t("delete.cameras", { n: cameras.length, rec }),
    count.detectors > 0 && t("delete.detectors", { n: count.detectors }),
    count.ownDetectors > 0 && t("delete.ownDetectors", { n: count.ownDetectors }),
    broken.length > 0 &&
      t("delete.rules", {
        n: broken.length,
        names: broken.slice(0, 3).join(", "),
        more: Math.max(0, broken.length - 3),
      }),
    folders > 0 && t("delete.placed", { n: folders }),
    lost > 0 && t("delete.drafts", { n: lost }),
    count.folders > 0 && t("delete.folders", { n: count.folders }),
    count.archives > 0 && t("delete.archives", { n: count.archives }),
    count.volumes > 0 && t("delete.volumes", { n: count.volumes }),
  ].filter((x) => x !== false);
  return (
    <ul className="bk-del">
      {lines.map((x) => (
        <li key={x}>{x}</li>
      ))}
      {skipped > 0 && (
        <li>
          <span className="sub">{t("delete.skipped", { n: skipped })}</span>
        </li>
      )}
    </ul>
  );
}
