import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { useLists } from "../queries";
import { inputMs, localInput } from "../../../core/zone";
import { useNow } from "../../../core/now";
import { useScheduleText } from "../schedule/useScheduleText";
import { MANUAL_MAX, SPARE, useModes } from "./useModes";

const TERMS = [30, 60, 120, 240, 480] as const;
const FIRST = 60;
const NAMES = 4;

/** Включить режим вручную на срок; null — «Обычная работа». */
export function TurnOnDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useT();
  const intl = useIntl();
  const now = useNow(1000);
  const { modes, current } = useLists();
  const { name, bySchedule, offRules, turnOn } = useModes();
  const [term, setTerm] = useState<number>(FIRST);
  const radio = useRef<HTMLInputElement>(null);
  const [time, setTime] = useState(() =>
    intl.formatDate(Date.now() + 3_600_000, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  );
  const { when } = useScheduleText();
  const mode = modes.find((m) => m.id === id);
  const list = offRules(mode);
  // Срок показан таким, каким его запишет turnOn: «8 часов» — без запаса на расхождение часов, как в старой
  const until = term ? new Date(Math.min(now + term * 60_000, now + MANUAL_MAX - SPARE)) : at(time, now);
  const late = until.getTime() - now > MANUAL_MAX;
  const bad = !term && (!time || late);
  return (
    <Dialog
      title={t("rules.mode.turnOnTitle", { name: name(id) })}
      onClose={onClose}
      focus={radio}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            primary
            disabled={bad}
            onClick={() => {
              onClose();
              void turnOn(id, until);
            }}
          >
            {t("rules.mode.turnOnDo")}
          </Button>
        </>
      }
    >
      <p>{t("rules.mode.nowIs", { name: name(current?.modeId), is: current?.modeId ? "yes" : "no" })}</p>
      <p>
        {t(!mode ? "rules.mode.offNone" : mode.off?.all ? "rules.mode.offAll" : "rules.mode.offSome", {
          n: list.length,
          more: Math.max(0, list.length - NAMES),
          names: list
            .slice(0, NAMES)
            .map((r) => `«${r.name}»`)
            .join(", "),
        })}
      </p>
      <fieldset className="msw">
        <legend>{t("rules.mode.howLong")}</legend>
        {[...TERMS, 0].map((min) => (
          <label key={min} className="msw-o">
            <input
              ref={min === FIRST ? radio : undefined}
              type="radio"
              name="term"
              checked={term === min}
              onChange={() => setTerm(min)}
            />
            {t("rules.mode.term", { min })}
          </label>
        ))}
        {!term && (
          <input
            type="time"
            aria-label={t("rules.mode.untilTime")}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        )}
      </fieldset>
      {bad ? (
        <div className="nt err" role="alert">
          {t(time ? "rules.mode.tooLong" : "rules.mode.noTime")}
        </div>
      ) : (
        <p role="status">
          {t("rules.mode.before")} <b>{when(until)}</b>{" "}
          {t("rules.mode.willBe", { name: name(id), next: name(bySchedule(new Date(until.getTime() + 1000))?.id) })}
        </p>
      )}
      <p className="sub">{t("rules.mode.limitHint")}</p>
    </Dialog>
  );
}

/** Ближайшее такое время: сегодня или завтра. */
function at(time: string, now: number): Date {
  const day = (ms: number) => inputMs(`${localInput(ms).slice(0, 10)}T${time}`);
  return new Date(day(now) > now ? day(now) : day(now + 86_400_000));
}
