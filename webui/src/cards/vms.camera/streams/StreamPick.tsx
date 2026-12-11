import { useRef, useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import type { Player } from "../../../core/video/player";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { declaredIn, streamDefaults, type Get } from "./useStream";
import { useStreamText } from "./useStreamText";

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/** «Поток в просмотре»: какой поток показывает видео вкладки. */
export function StreamPick({ camera, streams, player }: { camera: Unit; streams: Unit[]; player: Player }) {
  const t = useT();
  const text = useStreamText();
  const { kinds } = useSystem();
  // Как в старой: имя и параметры — с правками, ещё до «Применить»
  const drafts = useDrafts((d) => d.drafts);
  const [chosen, setChosen] = useState("");
  const alive = streams.filter((s) => s.status?.link !== "offline");
  const picked = alive.find((s) => s.uid === chosen) ?? alive[0] ?? streams[0];
  const rows = useRef(new Map<string, HTMLButtonElement | null>());
  const pick = (stream: Unit) => {
    setChosen(stream.uid);
    const { streamId, codec } = stream.properties;
    player.setOptions({
      codecs: typeof codec === "string" ? [codec] : [],
      ...(typeof streamId === "string" && { streamId }),
    });
  };
  return (
    <div
      className="cv-sps"
      role="radiogroup"
      aria-label={t("cam.vid.stream")}
      onKeyDown={(e) => {
        const step = STEPS[e.key];
        if (!step || !picked) return;
        e.preventDefault();
        const next = alive[(alive.indexOf(picked) + step + alive.length) % alive.length];
        if (!next) return;
        pick(next);
        rows.current.get(next.uid)?.focus();
      }}
    >
      <div className="cv-sps-h">{t("cam.vid.stream")}</div>
      {streams.map((s, i) => {
        const on = s === picked;
        const own: Get = (name) => shown(s, drafts[s.uid], ["properties", name]);
        const edited = shown(s, drafts[s.uid], ["name"]);
        const name = typeof edited === "string" ? edited : s.name;
        const defaults = streamDefaults(camera, i === 0, own, declaredIn(kinds.get(s.kind)?.schema.properties));
        const words = text.short((name) => own(name) ?? defaults[name]);
        const off = !alive.includes(s);
        return (
          <button
            key={s.uid}
            ref={(row) => void rows.current.set(s.uid, row)}
            type="button"
            role="radio"
            className="cv-sp"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            disabled={off}
            title={`${name}: ${words}${off ? `. ${t("view.offline")}` : ""}`}
            onClick={() => pick(s)}
          >
            <span className="cv-sp-r" aria-hidden="true" />
            <b>{name}</b>
            <span className="cv-sp-t">{words}</span>
            {off && <span className="pf-st bad">{t("view.stream.off")}</span>}
          </button>
        );
      })}
    </div>
  );
}
