import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { CatalogGroups } from "./CatalogGroups";
import { Labeled, SwitchLine, TextField } from "./Controls";
import { patchCatalog, toggle } from "./edits";
import { catalogOf, equal, type Catalog } from "./model";
import { Card, Page } from "./Page";
import { useGo } from "./useGo";
import { nextRun, useScheduleText, useWeekday } from "./useSchedule";
import { useAccessReference, useLabel, useMoment } from "./useWords";

const TABS = ["connection", "schedule", "groups"] as const;

export function CatalogPage({ catalog }: { catalog: Catalog }) {
  const t = useT();
  const go = useGo();
  const { state, server } = useAccess();
  const at = useNav((s) => s.place.tab);
  const tab = TABS.find((x) => x === at) ?? "groups";
  const count = state.groups.filter((g) => g.source?.catalogId === catalog.id).length;
  return (
    <Page
      crumbs={[
        ["", t("rail.access")],
        ["ugroups", t("access.groups")],
        ["cats", t("access.catalogs")],
      ]}
      icon={<Icon name="book-user" size={22} />}
      title={
        <>
          {t("access.catalogTitle", { name: catalog.name })}{" "}
          {!equal(catalog, catalogOf(server, catalog.id)) && (
            <span className="acc-own">{t("access.catalogEdited")}</span>
          )}
        </>
      }
      sub={t("access.catalogSub", { host: `${catalog.host}:${catalog.port}`, n: count })}
      tab={tab}
      onTab={(id) => go(`cat:${catalog.id}`, id, false)}
      tabs={TABS.map((id) => ({
        id,
        label: (
          <>
            {t(`access.catalogTab.${id}`)} {id === "groups" && <span className="acc-tabcnt">{count}</span>}
          </>
        ),
      }))}
    >
      {tab === "connection" && <Connection catalog={catalog} />}
      {tab === "schedule" && <Schedule catalog={catalog} />}
      {tab === "groups" && <CatalogGroups catalog={catalog} />}
    </Page>
  );
}

export const portOf = (text: string) => Math.min(65535, Math.max(1, Math.round(Number(text) || 636)));

function Connection({ catalog }: { catalog: Catalog }) {
  const t = useT();
  const { can } = useSystem();
  const { change } = useAccess();
  const locked = !can("applyAccess");
  const patch = (fields: Partial<Catalog>) => change(patchCatalog(catalog.id, () => fields));
  const field = (key: "host" | "bindDn" | "baseDn" | "filter" | "loginAttr" | "nameAttr", label: string) => (
    <TextField label={label} value={catalog[key]} disabled={locked} onChange={(v) => patch({ [key]: v })} />
  );
  return (
    <Card title={t("access.catalogTab.connection")}>
      <div className="g acc-g3">
        {field("host", t("access.server"))}
        <TextField
          type="number"
          min={1}
          max={65535}
          label={t("access.port")}
          value={String(catalog.port)}
          disabled={locked}
          onChange={(v) => patch({ port: portOf(v) })}
        />
        <div>
          <label>{"SSL"}</label>
          <SwitchLine
            on={catalog.ssl}
            label="SSL"
            style={{ padding: "6px 0" }}
            disabled={locked}
            onChange={(ssl) => patch({ ssl })}
          >
            {t(catalog.ssl ? "access.enabled" : "access.disabled")}
          </SwitchLine>
        </div>
        {field("bindDn", t("access.bindDn"))}
        {field("baseDn", "Base DN")}
        {field("filter", t("access.userFilter"))}
        {field("loginAttr", t("access.loginAttr"))}
        {field("nameAttr", t("access.nameAttr"))}
      </div>
      <SwitchLine
        style={{ marginBlockStart: 12 }}
        on={catalog.importOthers}
        label={t("access.importOthers")}
        note={t("access.importOthersNote")}
        disabled={locked}
        onChange={(importOthers) => patch({ importOthers })}
      />
    </Card>
  );
}

const WEEK = [1, 2, 3, 4, 5, 6, 7];
const USUAL = [1, 3, 5];
function Schedule({ catalog }: { catalog: Catalog }) {
  const t = useT();
  const weekday = useWeekday();
  const text = useScheduleText();
  const label = useLabel();
  const { can } = useSystem();
  const { syncTimezones } = useAccessReference();
  const { server, change } = useAccess();
  const moment = useMoment();
  const locked = !can("applyAccess");
  const { schedule } = catalog;
  // Когда следующий запуск по новому расписанию, сервер скажет после «Применить»: пока — по часам
  const saved = equal(catalogOf(server, catalog.id)?.schedule, schedule);
  const next = saved ? catalog.nextSyncAt : nextRun(schedule, new Date());
  const patch = (fields: Partial<Catalog["schedule"]>) =>
    change(patchCatalog(catalog.id, (c) => ({ schedule: { ...c.schedule, ...fields } })));
  const { days } = schedule;
  const zones = [...new Set([...syncTimezones, schedule.tz])];
  return (
    <Card title={t("access.schedule")}>
      <div className="g acc-g3">
        <Labeled label={t("access.howOften")}>
          {(id) => (
            <select
              id={id}
              value={schedule.every}
              disabled={locked}
              onChange={(e) => {
                const every = e.target.value === "week" ? "week" : "day";
                patch({ every, ...(every === "week" && days.length === WEEK.length && { days: USUAL }) });
              }}
            >
              <option value="day">{t("access.daily")}</option>
              <option value="week">{t("access.weekly")}</option>
            </select>
          )}
        </Labeled>
        <TextField
          type="time"
          label={t("access.time")}
          value={schedule.at}
          disabled={locked}
          onChange={(at) => at && patch({ at })}
        />
        <Labeled label={t("access.timezone")}>
          {(id) => (
            <select id={id} value={schedule.tz} disabled={locked} onChange={(e) => patch({ tz: e.target.value })}>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {label("zone", z)}
                </option>
              ))}
            </select>
          )}
        </Labeled>
      </div>
      {schedule.every === "week" && (
        <div className="acc-wz-f">
          <label>{t("access.weekdays")}</label>
          <div className="acc-chips" role="group" aria-label={t("access.weekdays")}>
            {WEEK.map((d) => (
              <label key={d} className={days.includes(d) ? "acc-chip pick on" : "acc-chip pick"}>
                <input
                  type="checkbox"
                  checked={days.includes(d)}
                  disabled={locked}
                  onChange={(e) => {
                    const next = toggle(days.map(String), String(d), e.target.checked).map(Number).sort();
                    if (next.length) patch({ days: next });
                    else toast(t("access.pickDay"));
                  }}
                />{" "}
                {weekday(d)}
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="nt" style={{ margin: "12px 0 0" }}>
        {t("access.syncRuns", { when: text(schedule) })}
        {next && ` ${t("access.syncNext", { when: moment(next) })}`}
      </div>
    </Card>
  );
}
