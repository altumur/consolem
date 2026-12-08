import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listJournal } from "../../../core/api/gen/contract";
import type { JournalEvent, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useStreamMessages } from "../../../core/units/Live";
import { useTime } from "../../../form/frame/time";
import { eventMs, type Timeline } from "./useTimeline";

const FEED_MAX = 30;
const BEFORE_MS = 30_000;
const LATE_MS = 2000;

interface Feed {
  items: JournalEvent[];
  withheld: number;
}
/** События, пока смотрят живое: журнал с начала показа, дальше — из потока. null — живое не идёт. */
export function useFeed({ uid }: Unit, since: number | null): Feed | null {
  const { can } = useSystem();
  const [fresh, setFresh] = useState<JournalEvent[]>([]);
  const from = (since ?? 0) - BEFORE_MS;
  const read = useQuery({
    queryKey: ["feed", uid, since],
    enabled: since !== null && can("listJournal"),
    gcTime: 0,
    queryFn: () => listJournal({ deviceId: uid, from: new Date(from).toISOString(), limit: FEED_MAX }),
  });
  useStreamMessages((m) => {
    if (since === null || m.type !== "journal.event") return;
    const e = m.payload as unknown as JournalEvent;
    if (e.deviceId === uid || e.cameraId === uid) setFresh((was) => [e, ...was].slice(0, FEED_MAX));
  });
  if (since === null) return null;
  const byId = new Map([...fresh, ...(read.data?.items ?? [])].map((e) => [e.id, e]));
  const items = [...byId.values()].filter((e) => eventMs(e) >= from).sort((a, b) => eventMs(b) - eventMs(a));
  return { items: items.slice(0, FEED_MAX), withheld: read.data?.withheldCount ?? 0 };
}

export function Events({ timeline, feed }: { timeline: Timeline; feed: Feed | null }) {
  const t = useT();
  const time = useTime();
  const { data, isFetching } = timeline.events;
  return (
    <>
      {feed && (
        <div className="vw-live-feed">
          <div className="vw-ph">{t("view.feed")}</div>
          {feed.items.length ? (
            <ul className="tl-ev">
              {feed.items.map((e) => (
                <li key={e.id}>
                  <span className="sub">{time.clock(eventMs(e))}</span> {e.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="sub">{t("view.feed.empty")}</p>
          )}
          {feed.withheld > 0 && <p className="sub">{t("view.withheld", { n: feed.withheld })}</p>}
        </div>
      )}
      <div className="vw-ph">{t("view.period")}</div>
      {data?.items.length ? (
        <ul className="tl-ev">
          {data.items.map((e) => {
            const at = eventMs(e);
            const written = Date.parse(e.at);
            return (
              <li key={e.id}>
                <button type="button" className="lk tl-go" onClick={() => timeline.go(at)}>
                  <span className="sub">{time.short(at)}</span> {e.text}
                  {written - at >= LATE_MS && (
                    <span className="sub"> {t("view.written", { at: time.clock(written) })}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sub">{t(isFetching ? "common.loading" : "view.period.empty")}</p>
      )}
      {data?.truncated && <p className="sub">{t("view.period.last")}</p>}
      {!!data?.withheldCount && <p className="sub">{t("view.withheld", { n: data.withheldCount })}</p>}
    </>
  );
}
