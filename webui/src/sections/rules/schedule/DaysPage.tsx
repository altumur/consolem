import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createDayGroup, deleteDayGroup, putDayGroup } from "../../../core/api/gen/contract";
import type { DayGroup, DayGroupWrite } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { scheduleDelete, usePending } from "../../../core/deletion/deletion";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { PageHead } from "../parts";
import { dayGroupsQuery, useAct, useLists } from "../queries";
import { useNow } from "../../../core/now";
import { usePage } from "../view";
import { GroupRule } from "./GroupRule";
import { iso, nextDays } from "./math";
import { useScheduleText } from "./useScheduleText";

const KEYS = ["dayGroups", "schedules", "modeCurrent", "rules"];
const bodyOf = ({ name, rules }: DayGroup): DayGroupWrite => ({ name, rules });

/** «Особые дни»: группы дат, общие для всех расписаний. Правка — сразу, с «Отменить». */
export function DaysPage() {
  const t = useT();
  const { can } = useSystem();
  const { groups } = useLists();
  const act = useAct();
  const add = async () => {
    const rules: DayGroupWrite["rules"] = [{ type: "range", from: iso(new Date()), to: "", yearly: false }];
    const res = await act(KEYS, () => createDayGroup({ name: t("rules.days.new"), rules }));
    if (!res) return;
    const { id, version, name } = res.value;
    toast(t("rules.days.added", { name }), {
      label: t("common.undo"),
      run: () => void act(KEYS, () => deleteDayGroup(id, ifMatch(version))),
    });
  };
  return (
    <>
      <PageHead under={t("rules.schedules")} title={t("rules.days")} sub={t("rules.days.sub")} />
      <div className="sc">
        {groups.map((g) => (
          <GroupCard key={g.id} group={g} />
        ))}
        {can("createDayGroup") && (
          <div className="rl-foot">
            <Button small onClick={() => void add()}>
              <Icon name="plus" />
              {t("rules.days.group")}
            </Button>
          </div>
        )}
        <p className="sub">{t("rules.days.hint")}</p>
      </div>
    </>
  );
}

function GroupCard({ group: g }: { group: DayGroup }) {
  const t = useT();
  const text = useScheduleText();
  const client = useQueryClient();
  const { can } = useSystem();
  const { schedules } = useLists();
  const { open } = usePage();
  const act = useAct();
  const pending = usePending(g.id);
  const now = useNow(30_000);
  const [deleting, setDeleting] = useState(false);
  const editable = can("putDayGroup") && !pending;
  const uses = schedules.filter((s) => s.overrides.some((o) => o.dayGroupId === g.id));
  const what = (s: (typeof uses)[number]) =>
    s.overrides
      .filter((o) => o.dayGroupId === g.id)
      .map(text.special)
      .join(", ");
  const save = async (next: DayGroupWrite) => {
    const res = await act(KEYS, () => putDayGroup(g.id, next, ifMatch(g.version)));
    if (!res) return;
    toast(t("rules.days.saved", { name: res.value.name }), {
      label: t("common.undo"),
      run: () => void act(KEYS, () => putDayGroup(g.id, bodyOf(g), ifMatch(res.value.version))),
    });
  };
  const commit = async () => {
    const fresh = client.getQueryData(dayGroupsQuery.queryKey)?.find((x) => x.id === g.id) ?? g;
    if (await act(KEYS, () => deleteDayGroup(g.id, ifMatch(fresh.version)))) toast(t("rules.days.deleted"));
  };
  const add = (rule: DayGroupWrite["rules"][number]) => void save({ ...bodyOf(g), rules: [...g.rules, rule] });
  return (
    <div className={pending ? "card sch-grp pending" : "card sch-grp"} role="group" aria-label={g.name}>
      <div className="ch sch-gh">
        <input
          key={g.name}
          type="text"
          aria-label={t("rules.days.name")}
          defaultValue={g.name}
          disabled={!editable}
          onBlur={(e) => {
            const name = e.target.value.trim();
            if (name && name !== g.name) void save({ ...bodyOf(g), name });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        {can("deleteDayGroup") && (
          <Button small disabled={!!pending} onClick={() => setDeleting(true)}>
            {t("rules.delete")}
          </Button>
        )}
      </div>
      <div className="cb">
        {g.rules.map((r, i) => (
          <GroupRule
            key={`${i}${JSON.stringify(r)}`}
            rule={r}
            onChange={
              editable
                ? (next) => void save({ ...bodyOf(g), rules: next ? g.rules.with(i, next) : g.rules.toSpliced(i, 1) })
                : null
            }
          />
        ))}
        {!g.rules.length && <p className="sub">{t("rules.days.noDates")}</p>}
        {editable && (
          <div className="rl-foot">
            <Button small onClick={() => add({ type: "range", from: iso(new Date()), to: "", yearly: false })}>
              <Icon name="plus" />
              {t("rules.days.addRange")}
            </Button>
            <Button small onClick={() => add({ type: "ord", nth: 2, dow: 7, month: 5 })}>
              <Icon name="plus" />
              {t("rules.days.addOrd")}
            </Button>
          </div>
        )}
        <p className="sub">
          {t("rules.days.next", { list: nextDays(g, 5, new Date(now)).map(text.shortDate).join(", ") || "—" })}
        </p>
        <p className="sub">
          {t(uses.length ? "rules.days.uses" : "rules.days.noUses")}
          {uses.map((s) => (
            <span key={s.id}>
              {" "}
              <button type="button" className="lk" onClick={() => open({ type: "schedule", id: s.id })}>
                {s.name}
              </button>
              {` (${what(s)})`}
            </span>
          ))}
        </p>
      </div>
      {deleting && (
        <Confirm
          danger
          title={t("rules.days.deleteTitle")}
          action={t("rules.deleteDo", { n: 1 })}
          count={1}
          onConfirm={() => scheduleDelete([g.id], `«${g.name}»`, () => void commit())}
          onClose={() => setDeleting(false)}
        >
          <p>{t("rules.deleteLoss")}</p>
          <ul className="bk-del">
            <li>{`«${g.name}»`}</li>
          </ul>
          <p>{t(uses.length ? "rules.days.deleteUses" : "rules.days.noUses")}</p>
          {uses.length > 0 && (
            <ul className="bk-del">
              {uses.map((s) => (
                <li key={s.id}>{`«${s.name}» — ${what(s)}`}</li>
              ))}
            </ul>
          )}
          <p>{t("rules.days.deleteStays")}</p>
        </Confirm>
      )}
    </div>
  );
}
