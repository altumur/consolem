import { useId, useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Suggest } from "../../ui/Suggest";
import { toast } from "../../ui/toasts";
import { RefField } from "../RefField";
import { badStart, bulkRows, NO_ARCHIVE, NO_BULK, type Bulk } from "./bulk";
import { deviceKinds, modelsOf, vendorsOf } from "./device";
import { editRows, useAdd, type PlanRow } from "./store";
import type { Facts } from "./useFacts";

const FOLDERS = { "x-ref": { implements: ["core.folder/1"], scope: "domain" } };
const TEXT = ["login", "password", "name", "firstIp", "firstId", "lat", "lon", "azimuth"] as const;

/** Задать одно и то же отмеченным строкам плана. Пустое поле ничего не меняет. */
export function PlanBulk({ rows, facts, onClose }: { rows: readonly PlanRow[]; facts: Facts; onClose: () => void }) {
  const t = useT();
  const system = useSystem();
  const plan = useAdd((s) => s.rows);
  const id = useId();
  const [bulk, setBulk] = useState<Bulk>(NO_BULK);
  const put = (change: Partial<Bulk>) => setBulk({ ...bulk, ...change });
  const kind = deviceKinds(system)[0] ?? "";
  // Хранилище не у каждого сервера своё: предлагаем всё, что годится хоть одной строке
  const archives = [
    ...new Map(rows.flatMap((r) => facts.archives(bulk.server || r.serverId)).map((a) => [a.uid, a.name])),
  ];
  const apply = () => {
    const ids = new Set(rows.map((r) => r.id));
    const next = bulkRows(rows, bulk, {
      system,
      reaches: (serverId, archive) => facts.archives(serverId).some((a) => a.uid === archive),
      busy: new Set(plan.filter((r) => !ids.has(r.id)).map((r) => r.device.identifier)),
    });
    editRows(ids, (row) => next.get(row.id) ?? {});
    toast(t("add.bulkDone", { n: rows.length }));
    onClose();
  };
  const select = (
    key: "server" | "archive" | "record" | "schedule",
    options: readonly (readonly [string, string])[],
  ) => (
    <div className="dev-field">
      <label htmlFor={id + key}>{t(`add.f.${key}`)}</label>
      <select
        id={id + key}
        className="dev-inline-select"
        value={bulk[key]}
        onChange={(e) => put({ [key]: e.target.value })}
      >
        <option value="">{t("add.keep")}</option>
        {options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
  const suggest = (key: "vendor" | "model", options: string[]) => (
    <div className="dev-field">
      <label htmlFor={id + key}>{t(`add.f.${key}`)}</label>
      <Suggest
        id={id + key}
        className="dev-inline-input"
        value={bulk[key]}
        options={options}
        onChange={(v) => put(key === "vendor" ? { vendor: v, model: "" } : { model: v })}
      />
    </div>
  );
  return (
    <div className="plan-bulk">
      <div className="plan-bulk-hd">
        <b>{t("add.bulk")}</b>
        <span className="sub">{t("add.bulkAbout", { n: rows.length })}</span>
      </div>
      <div className="plan-bulk-body" style={{ display: "block" }}>
        <div className="plan-bulk-grid">
          {TEXT.map((key) => (
            <div key={key} className="dev-field">
              <label htmlFor={id + key}>{t(`add.f.${key}`)}</label>
              <input
                id={id + key}
                className="dev-inline-input"
                type={key === "password" ? "password" : "text"}
                autoComplete={key === "password" ? "new-password" : "off"}
                placeholder={t("add.keep")}
                value={bulk[key]}
                onChange={(e) => put({ [key]: e.target.value })}
              />
            </div>
          ))}
          {suggest("vendor", vendorsOf(system, kind))}
          {suggest("model", modelsOf(system, kind, bulk.vendor || (rows[0]?.device.vendor ?? "")))}
          {select(
            "server",
            facts.servers.map((s) => [s.uid, s.name] as const),
          )}
          {select("archive", [[NO_ARCHIVE, t("add.noArchive")], ...archives])}
          {bulk.archive !== NO_ARCHIVE &&
            select(
              "record",
              facts.modes(bulk.archive).map((m) => [m, t(`add.record.${m}`)] as const),
            )}
          {bulk.record === "sched" &&
            select(
              "schedule",
              facts.schedules.map((s) => [s.id, s.name] as const),
            )}
          <div className="dev-field">
            <label htmlFor={id + "folder"}>{t("add.f.folder")}</label>
            <RefField
              id={id + "folder"}
              schema={FOLDERS}
              value={bulk.folder ? [bulk.folder] : []}
              multiple={false}
              bad={false}
              empty={t("add.keep")}
              self={{ uid: "", domainId: facts.domainId }}
              onChange={([uid = ""]) => put({ folder: uid })}
            />
          </div>
        </div>
      </div>
      <div className="plan-bulk-ft">
        <Button small onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button small primary disabled={badStart(bulk) || Object.values(bulk).every((v) => v === "")} onClick={apply}>
          {t("add.bulkGo")}
        </Button>
      </div>
    </div>
  );
}
