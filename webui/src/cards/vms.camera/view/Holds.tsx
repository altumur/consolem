import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { deleteHold, listUnitHolds, verifyHold } from "../../../core/api/gen/contract";
import type { Hold, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { toast } from "../../../ui/toasts";
import { HoldDialog } from "./HoldDialog";
import { HoldWarnings } from "./HoldWarnings";
import { useTime } from "../../../form/frame/time";
import type { Timeline } from "./useTimeline";

const holdsKey = (uid: string) => ["holds", uid];
export function useHolds({ uid }: Unit) {
  const { can } = useSystem();
  const read = useInfiniteQuery({
    queryKey: holdsKey(uid),
    enabled: can("listUnitHolds"),
    queryFn: ({ pageParam }) => listUnitHolds(uid, { limit: 50, ...(pageParam && { cursor: pageParam }) }),
    initialPageParam: "",
    getNextPageParam: (page) => page.nextCursor,
  });
  return { items: read.data?.pages.flatMap((p) => p.items) ?? [], read };
}

interface Props {
  unit: Unit;
  timeline: Timeline;
  holds: ReturnType<typeof useHolds>;
}
/** Удержания: отрезки записи, которые не удалит срок хранения. */
export function Holds({ unit, timeline, holds: { items, read } }: Props) {
  const t = useT();
  const { can } = useSystem();
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const reload = () => void client.invalidateQueries({ queryKey: holdsKey(unit.uid) });
  return (
    <>
      <HoldWarnings unit={unit} />
      {items.length ? (
        <table className="ca-tbl">
          <tbody>
            {items.map((hold) => (
              <HoldRow key={hold.id} hold={hold} onGone={reload} />
            ))}
          </tbody>
        </table>
      ) : (
        <p className="sub">{t(read.isLoading ? "common.loading" : "view.holds.empty")}</p>
      )}
      {read.hasNextPage && (
        <button type="button" className="lk" onClick={() => void read.fetchNextPage()}>
          {t("view.more")}
        </button>
      )}
      {can("createUnitHold") && (
        <div className="ca-foot">
          <Button small onClick={() => setAdding(true)}>
            {t("view.hold.add")}
          </Button>
        </div>
      )}
      {adding && <HoldDialog unit={unit} timeline={timeline} onClose={() => setAdding(false)} onCreated={reload} />}
    </>
  );
}

const STATES = {
  here: "view.hold.here",
  pushing: "view.hold.pushing",
  pushed: "view.hold.pushed",
  kept: "view.hold.kept",
  "at risk": "view.hold.atRisk",
  garbled: "view.hold.garbled",
  lost: "view.hold.lost",
  empty: "view.hold.empty",
} as const;
const isState = (s: string): s is keyof typeof STATES => s in STATES;
const RESULTS = {
  ok: "view.hold.ok",
  damaged: "view.hold.garbled",
  pending: "view.hold.pending",
  unverified: "view.hold.unverified",
  empty: "view.hold.noFrames",
} as const;
const isResult = (s: string): s is keyof typeof RESULTS => s in RESULTS;

function HoldRow({ hold, onGone }: { hold: Hold; onGone: () => void }) {
  const t = useT();
  const time = useTime();
  const problemText = useProblemText();
  const { can } = useSystem();
  const [checked, setChecked] = useState("");
  const [asked, setAsked] = useState(false);
  const at = (iso: string) => time.short(Date.parse(iso));
  const states = hold.states.map(({ state, why }) => {
    const words = isState(state) ? t(STATES[state]) : state;
    return why ? `${words}: ${why}` : words;
  });
  const check = async () => {
    try {
      const { results } = await verifyHold(hold.id);
      const say = (result: string) => (isResult(result) ? t(RESULTS[result]) : result);
      setChecked(results.map((r) => `${r.recordingId}: ${say(r.result)}`).join("; "));
    } catch (e) {
      toast(problemText(e));
    }
  };
  const release = async () => {
    try {
      await deleteHold(hold.id);
      onGone();
    } catch (e) {
      toast(problemText(e));
    }
  };
  return (
    <tr>
      <td>
        {at(hold.from)}–{at(hold.to)}
        <div className="sub">{hold.note}</div>
      </td>
      <td>
        <span className="sub">
          {hold.by}, {at(hold.at)}
        </span>
        <div>{hold.releasedAt ? t("view.hold.released") : states.join("; ")}</div>
        <div className="sub">{checked}</div>
      </td>
      <td className="ca-x">
        {can("verifyHold") && (
          <Button small onClick={() => void check()}>
            {t("view.hold.check")}
          </Button>
        )}{" "}
        {can("deleteHold") && (
          <Button small onClick={() => setAsked(true)}>
            {t("view.hold.release")}
          </Button>
        )}
        {asked && (
          <Confirm
            title={t("view.hold.releaseTitle")}
            action={t("view.hold.release")}
            danger
            count={1}
            onConfirm={() => void release()}
            onClose={() => setAsked(false)}
          >
            {t("view.hold.releaseText")}
          </Confirm>
        )}
      </td>
    </tr>
  );
}
