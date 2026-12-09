import { compareText } from "../core/i18n/compare";
import { useQuery } from "@tanstack/react-query";
import { FormattedMessage } from "react-intl";
import type { ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import { unitQuery } from "../core/units/queries";
import { useSizeText } from "../form/storage/size";
import type { DetectorRow } from "../tree/detectors/rows";
import { useDetectors } from "../tree/detectors/useDetectors";
import { gpuOf, isComputed } from "../tree/gpu";
import { Card } from "../ui/Card";
import { Icon } from "../ui/Icon";
import { Labelled } from "../ui/Labelled";
import { ListCard } from "../ui/ListCard";
import { Tiles } from "../ui/Tiles";

/** Видеокарта сервера: чем занята и чьи детекторы считает. */
export function GpuPage({ serverId }: { serverId: string }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const sizeText = useSizeText();
  const server = useQuery(unitQuery(serverId)).data;
  const gpu = gpuOf(server);
  const rows = useDetectors({ of: "server", uid: serverId }).rows?.filter(isComputed);
  const cameras = rows && byCamera(rows);
  return (
    <>
      <Card title={t("gpu.title")}>
        <div className="g">
          <Labelled label={t("gpu.model")}>
            {(id) => <input id={id} type="text" value={gpu?.model ?? "—"} readOnly disabled />}
          </Labelled>
          <Labelled label={t("gpu.memory")}>
            {(id) => <input id={id} type="text" value={sizeText(gpu?.memoryBytes)} readOnly disabled />}
          </Labelled>
        </div>
        <Tiles
          gap
          items={[
            { id: "load", label: t("gpu.load"), value: `${gpu?.load ?? 0}%` },
            { id: "cameras", label: t("gpu.cameras"), value: cameras?.length ?? "…" },
            { id: "detectors", label: t("gpu.detectors"), value: rows?.length ?? "…" },
          ]}
        />
        <p className="sub" style={{ marginBlockStart: 10 }}>
          <FormattedMessage id="gpu.note" values={{ name: server?.name ?? "—", b: (x: ReactNode) => <b>{x}</b> }} />
        </p>
      </Card>
      <ListCard
        name={`gpucam:${serverId}`}
        title={t("gpu.list")}
        items={cameras}
        keyOf={([camera]) => camera.uid}
        text={([camera, list]) => [camera.name, camera.properties["ip"], ...list.map((d) => d.unit.name)]}
        placeholder={t("gpu.find")}
        empty={t("gpu.none")}
        noun={(n) => t("gpu.noun", { n })}
        row={([camera, list]) => (
          <div className="it" onClick={() => go({ app: "hw", node: camera.uid, tab: "det" }, { link: true })}>
            <span>
              <span className="ici ici-camera">
                <Icon name="cctv" />
              </span>
            </span>
            <span>
              {camera.name}
              <small>{list.map((d) => d.unit.name).join(", ")}</small>
            </span>
            <span className="sub">{list.length}</span>
          </div>
        )}
      />
    </>
  );
}

function byCamera(rows: readonly DetectorRow[]) {
  const out = new Map<string, readonly [NonNullable<DetectorRow["owner"]>, DetectorRow[]]>();
  for (const row of rows) {
    if (!row.owner) continue;
    const at = out.get(row.owner.uid);
    if (at) at[1].push(row);
    else out.set(row.owner.uid, [row.owner, [row]]);
  }
  return [...out.values()].sort(([a], [b]) => compareText(a.name, b.name));
}
