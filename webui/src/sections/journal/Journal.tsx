import { useMutation } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { saveFile } from "../../ui/saveFile";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { Chips } from "./Chips";
import { RANGES, START, type Range } from "./conditions";
import { readCsv } from "./csv";
import { EventList } from "./EventList";
import { EventPanel } from "./EventPanel";
import { Operations } from "./Operations";
import { Pages } from "./Pages";
import { readEvent, useEvent, useFacets, useLiveJournal, usePage, useParams } from "./queries";
import { keepSearch, refine, useJournal } from "./state";
import { eventTime, useTime } from "./useTime";
import { useNames } from "./words";

const HOUR = 3_600_000;
const RANGE_IDS = Object.keys(RANGES) as Range[];

export function Journal() {
  const { can } = useSystem();
  const view = useJournal((s) => s.view);
  useEventLink();
  return view === "ops" || !can("listJournal") ? <Operations /> : <Events />;
}

/** Ссылка #log=ev:…: час до события и час после, служебные видны. */
function useEventLink() {
  const problem = useProblemText();
  const place = useNav((s) => s.place);
  useEffect(() => {
    const id = place.event;
    if (!id) return;
    let left = false;
    readEvent(id).then(
      (event) => {
        if (left || !event) return;
        const at = eventTime(event);
        refine(() => ({ ...START, span: { from: at - HOUR, to: at + HOUR }, service: true }), {
          typed: "",
          text: "",
          event: id,
          reveal: id,
        });
      },
      (e: unknown) => {
        toast(problem(e));
      },
    );
    return () => {
      left = true;
    };
  }, [place, problem]);
}

function Events() {
  const t = useT();
  const problem = useProblemText();
  const names = useNames();
  const page = usePage();
  const { conditions, event } = useJournal((s) => s);
  const items = page.data?.items ?? [];
  const open = useEvent(event, items);
  useLiveJournal([...new Set(items.flatMap((e) => e.deviceId ?? []))]);
  if (!page.data)
    return (
      <div className="pj pj-nohd">
        <p className="pj-mu">{page.error ? problem(page.error) : t("log.reading")}</p>
      </div>
    );
  return (
    <div className="pj pj-nohd">
      <div className="pj-top">
        <Chips names={names} />
        <div className="pj-seg" role="group" aria-label={t("log.period")} style={{ marginInlineStart: "auto" }}>
          {RANGE_IDS.map((id) => {
            const on = !conditions.span && conditions.range === id;
            return (
              <button
                key={id}
                type="button"
                className={on ? "on" : ""}
                aria-pressed={on}
                onClick={() => {
                  refine((c) => ({ ...c, range: id, span: null }));
                }}
              >
                {t(`log.range.${id}`)}
              </button>
            );
          })}
        </div>
      </div>
      <Summary />
      <div className="pj-body">
        <div className="pj-main">
          <div className="pj-listbox">
            <EventList items={items} names={names} />
          </div>
          <Pages page={page.data} busy={page.isFetching} />
        </div>
        <aside className="pj-side" aria-label={t("log.details")}>
          {open ? (
            <EventPanel key={open.id} event={open} />
          ) : (
            <div className="pj-det pj-det-0">
              <p className="pj-mu">{t("log.pick")}</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Summary() {
  const t = useT();
  const intl = useIntl();
  const { can, feature } = useSystem();
  const problem = useProblemText();
  const time = useTime();
  const names = useNames();
  const p = useParams();
  const page = usePage().data;
  const facets = useFacets();
  const conditions = useJournal((s) => s.conditions);
  const { span, range, service, levels } = conditions;
  const csv = useMutation({
    mutationFn: () => readCsv(p, time.timeZone, intl.locale),
    onSuccess: ({ name, text, rows }) => {
      saveFile(name, text, "text/csv;charset=utf-8");
      toast(t("log.csvDone", { n: rows, f: name }));
    },
    onError: (e) => {
      toast(problem(e));
    },
  });
  if (!page) return null;
  const period = span ? time.span(span.from, span.to) : t(`log.per.${range}`);
  const services = facets && !levels.length && !service ? (facets.counts.level.get("service") ?? 0) : 0;
  const shown = facets?.total ?? page.items.length;
  const save = () => {
    const name = names.search(conditions) || t("log.category.all");
    if (keepSearch("saved", { name, conditions: { ...conditions, span: null } }))
      toast(t("log.savedDone", { x: name }));
    else toast(t("log.saveFailed"));
  };
  return (
    <div className="pj-sum">
      <span>
        {t("log.shown")}{" "}
        <b>
          {intl.formatNumber(shown)}
          {!facets && page.next && "+"}
        </b>{" "}
        {facets ? t("log.ofPeriod", { n: facets.periodTotal, period }) : period}
      </span>
      {services > 0 && (
        <span>
          · {t("log.serviceHidden", { n: services })}{" "}
          <LinkButton
            onClick={() => {
              refine((c) => ({ ...c, service: true }));
            }}
          >
            {t("log.show")}
          </LinkButton>
        </span>
      )}
      {service && !levels.length && (
        <span>
          ·{" "}
          <LinkButton
            onClick={() => {
              refine((c) => ({ ...c, service: false }));
            }}
          >
            {t("log.serviceHide")}
          </LinkButton>
        </span>
      )}
      {page.withheld > 0 && <span>· {t("log.withheld", { n: page.withheld })}</span>}
      <span className="pj-mu">· {t("log.took", { ms: page.ms })}</span>
      <span className="pja-save">
        {can("exportJournal") && (
          <LinkButton
            onClick={() => {
              if (csv.isPending) return;
              if (!page.items.length) toast(t("log.csvEmpty"));
              else {
                toast(t("log.csvStart"));
                csv.mutate();
              }
            }}
          >
            <Icon name="download" /> {t("log.csv")}
          </LinkButton>
        )}
        {feature("journalSearch") && (
          <LinkButton onClick={save}>
            <Icon name="star" /> {t("log.save")}
          </LinkButton>
        )}
      </span>
    </div>
  );
}

function LinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="lk lk-act" onClick={onClick}>
      {children}
    </button>
  );
}
