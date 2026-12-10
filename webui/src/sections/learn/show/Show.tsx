import { useEffect } from "react";
import { useT } from "../../../core/i18n/I18n";
import { leaveShow, showAddress } from "../../../core/learn/mode";
import type { ChapterId } from "../chapters";
import { openChapter, play, useShow } from "./player";
import { Panel } from "./Panel";
import { Pointer } from "./Pointer";
import { useControls } from "./useControls";
import "./show.css";

/** Показ главы из адреса страницы. */
export default function Show() {
  const address = showAddress();
  const chapter = openChapter(address);
  if (!address) return null;
  return chapter ? (
    <Player chapter={chapter} step={address.step} paused={!address.play} all={address.all} />
  ) : (
    <Missing />
  );
}

interface PlayerProps {
  chapter: ChapterId;
  step: number;
  paused: boolean;
  all: boolean;
}
function Player({ chapter, step, paused, all }: PlayerProps) {
  const closed = useShow((s) => s.phase === "closed");
  useEffect(() => {
    void play(chapter, step, paused);
  }, [chapter, step, paused]);
  useControls(chapter, all, !closed);
  if (closed) return null;
  return (
    <>
      <Pointer />
      <Panel chapter={chapter} all={all} />
    </>
  );
}

function Missing() {
  const t = useT();
  return (
    <div className="tour-panel" role="alert" style={{ insetInlineStart: 16, insetBlockEnd: 16 }}>
      <p className="tour-ti">{t("learn.missing")}</p>
      <p className="tour-say">{t("learn.missingWhy")}</p>
      <div className="tour-btns">
        <button type="button" className="btn pri s" onClick={() => leaveShow()}>
          {t("learn.catalog")}
        </button>
      </div>
    </div>
  );
}
