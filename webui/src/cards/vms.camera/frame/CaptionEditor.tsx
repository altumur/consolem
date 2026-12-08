import { useRef, useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { editUnit, useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import type { MessageKey } from "../../../core/i18n/languages";
import { useSystem } from "../../../core/kinds/SystemProvider";
import type { FieldSchema } from "../../../form/schema";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { CopyButton } from "../copy/CopyDialog";
import { box, fits, inFrame, look, sizeOf, type Caption, type Look } from "./caption";
import { CaptionForm } from "./CaptionForm";
import { CaptionShapes } from "./CaptionShapes";
import type { Player } from "../../../core/video/player";
import { useFrameVideo } from "./useFrameVideo";
import { FrameStage } from "../../../form/frame/FrameStage";
import { arrowStep, WIDTH, type Point } from "../../../form/frame/geometry";

const PATH = ["properties", "overlayTexts"];
const COPIED = ["overlay"] as const;
const NEW_COLOR = "#000000";
const isCaption = (v: unknown): v is Caption => typeof v === "object" && v !== null;
export const captionsOf = (value: unknown): Caption[] => (Array.isArray(value) ? value.filter(isCaption) : []);

type Busy = { what: "add" } | { what: "type"; text: string } | { what: "drag"; from: Point; was: Point } | null;

/** Наложение текста: надписи на кадре. Правка сразу в черновик. */
export function CaptionEditor({ unit, schema, player }: { unit: Unit; schema: FieldSchema; player: Player }) {
  const t = useT();
  const { video, caption, take } = useFrameVideo(player, unit);
  const { can } = useSystem();
  const value = useDrafts((s) => shown(unit, s.drafts[unit.uid], PATH));
  const [chosen, setChosen] = useState<number | null>(null);
  const [view, setView] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const stage = useRef<HTMLDivElement>(null);
  const field: FieldSchema & { maxItems?: number } = schema.properties?.["overlayTexts"] ?? {};
  const fields = field.items?.properties ?? {};
  const max = field.maxItems ?? 100;
  const list = captionsOf(value);
  const looks = list.map((c) => look(c, fields));
  const canEdit = can("patchUnit") && !field.readOnly;
  const at = chosen === null ? undefined : looks[chosen];

  const save = (next: Caption[]) =>
    editUnit(unit, PATH, next.length || unit.properties["overlayTexts"] ? next : undefined);
  const change = (patch: Caption) => save(list.map((c, i) => (i === chosen ? { ...c, ...patch } : c)));
  const pick = (index: number | null) => {
    setChosen(index);
    setBusy(null);
    setView(false);
  };
  const remove = (index: number) => {
    save(list.filter((_, i) => i !== index));
    pick(null);
  };
  const add = (pos: Point) => {
    const height = look({}, fields).height;
    const text = unit.name.slice(0, fields["text"]?.maxLength);
    save([...list, { text, pos, color: NEW_COLOR, height, size: sizeOf(height) }]);
    setChosen(list.length);
    setBusy({ what: "type", text });
  };
  const endTyping = () => {
    if (busy?.what !== "type") return;
    if (busy.text.trim()) change({ text: busy.text });
    setBusy(null);
  };
  const onDown = (p: Point, hit: string | null) => {
    endTyping();
    if (busy?.what === "add") {
      add(p);
      return;
    }
    const index = hit === null ? null : Number(hit);
    const was = index === null ? undefined : looks[index]?.pos;
    setChosen(index);
    setBusy(was ? { what: "drag", from: p, was } : null);
  };
  const moveTo = (of: Look, p: Point) => change({ pos: inFrame(of, p) });
  const onMove = (p: Point) => {
    if (busy?.what !== "drag" || !at) return;
    moveTo(at, [busy.was[0] + p[0] - busy.from[0], busy.was[1] + p[1] - busy.from[1]]);
  };
  const onKey = (key: string, shiftKey: boolean): boolean => {
    const step = arrowStep(key, shiftKey);
    if (busy?.what === "add") {
      if (key === "Enter") add([0, 0]);
      else if (key === "Escape") setBusy(null);
      else return step !== null;
      return true;
    }
    if (!at || chosen === null) return step !== null;
    if (step) moveTo(at, [at.pos[0] + step[0], at.pos[1] + step[1]]);
    else if (key === "Delete" || key === "Backspace") remove(chosen);
    else if (key === "Enter" || key === "F2") setBusy({ what: "type", text: at.text });
    else if (key === "Escape") setChosen(null);
    else return false;
    return true;
  };
  const hint: MessageKey = view
    ? "cam.text.hint.view"
    : busy?.what === "type"
      ? "cam.text.hint.inline"
      : busy?.what === "add"
        ? "cam.text.hint.add"
        : at
          ? "cam.text.hint.picked"
          : list.length
            ? "cam.text.hint.any"
            : "cam.text.hint.none";
  const typing = busy?.what === "type" && at;
  return (
    <div className="pm-grid">
      <div className="pm-left">
        <div className="dw-tools">
          {canEdit && (
            <Button
              small
              className={busy?.what === "add" ? "on" : ""}
              aria-pressed={busy?.what === "add"}
              disabled={list.length >= max}
              title={list.length >= max ? t("cam.text.full", { max }) : undefined}
              onClick={() => {
                pick(null);
                setBusy(busy?.what === "add" ? null : { what: "add" });
                stage.current?.focus({ preventScroll: true });
              }}
            >
              <Icon name="plus" />
              {t("cam.text.add")}
            </Button>
          )}
          <span className="dw-lay">
            <Button
              small
              className={view ? "on" : ""}
              aria-pressed={view}
              title={t("cam.text.viewHint")}
              onClick={() => {
                pick(null);
                setView(!view);
              }}
            >
              <Icon name={view ? "eye-off" : "eye"} />
              {t("cam.frame.asOperator")}
            </Button>
          </span>
        </div>
        <FrameStage
          ref={stage}
          behind={video}
          overlay="ot-ov"
          label={t("cam.text.frame")}
          className={busy?.what === "add" ? "ot-stage draw" : "ot-stage"}
          {...(canEdit &&
            !view && {
              onDown,
              onMove,
              onUp: () => busy?.what === "drag" && setBusy(null),
              onDouble: () => at && setBusy({ what: "type", text: at.text }),
              onKey,
            })}
          over={
            <>
              {typing && (
                <input
                  type="text"
                  className="ot-inl"
                  autoFocus
                  aria-label={t("cam.text.textLabel")}
                  maxLength={fields["text"]?.maxLength}
                  value={busy.text}
                  style={{
                    insetInlineStart: `${at.pos[0] * 100}%`,
                    top: `${at.pos[1] * 100}%`,
                    fontSize: `${(box(at).size / WIDTH) * 100}cqw`,
                    fontFamily: at.font,
                    color: at.color,
                  }}
                  onChange={(e) => setBusy({ what: "type", text: e.target.value })}
                  onBlur={endTyping}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") endTyping();
                    else if (e.key === "Escape") setBusy(null);
                    else return;
                    e.preventDefault();
                    e.stopPropagation();
                    stage.current?.focus({ preventScroll: true });
                  }}
                />
              )}
              <span className="pm-frame-t ot-frame-t">{caption}</span>
            </>
          }
        >
          <CaptionShapes looks={looks} chosen={chosen} typing={Boolean(typing)} view={view} />
        </FrameStage>
        <div className="pm-under">
          <p className="sub dw-hint">{t(hint)}</p>
          {take(t("cam.text.take"), t("cam.text.takeHint"))}
        </div>
      </div>
      <div className="pm-right">
        <div className="pm-h">
          {t("cam.text.list")}
          <span className="sub ot-cnt">{t("cam.text.count", { n: list.length, max })}</span>
          {canEdit && list.length > 1 && (
            <button
              type="button"
              className="lk pm-clr"
              onClick={() => {
                save([]);
                pick(null);
              }}
            >
              {t("cam.frame.removeAll")}
            </button>
          )}
        </div>
        <div className="pm-list ot-list">
          {looks.map((l, i) => (
            <div key={i} className={chosen === i ? "ot-row on" : "ot-row"}>
              <div className="ot-rh">
                <i className="dw-sw ot-sw" style={{ background: l.color }} />
                <button
                  type="button"
                  className="lk ot-name"
                  aria-expanded={chosen === i}
                  title={l.text}
                  onClick={() => pick(chosen === i ? null : i)}
                >
                  {l.text || t("cam.text.blank")}
                </button>
                {!fits(l) && (
                  <span className="ot-warn" title={t("cam.text.outside")}>
                    <Icon name="triangle-alert" />
                  </span>
                )}
                <span className="sub ot-meta">{`${l.font}, ${Math.round(l.height * 100)} %`}</span>
                {canEdit && (
                  <Button
                    small
                    className="pm-del"
                    title={t("cam.text.removeHint")}
                    aria-label={t("cam.text.remove", { name: l.text })}
                    onClick={() => remove(i)}
                  >
                    <Icon name="trash" />
                  </Button>
                )}
              </div>
              {chosen === i && <CaptionForm unit={unit} of={l} fields={fields} locked={!canEdit} onChange={change} />}
            </div>
          ))}
          {!list.length && <p className="sub pm-empty">{t("cam.text.empty")}</p>}
        </div>
        {list.length > 0 && canEdit && (
          <div className="ot-copy">
            <CopyButton unit={unit} groups={COPIED} />
          </div>
        )}
        <div className="nt pm-who">
          <div className="pm-h">{t("cam.text.who")}</div>
          <ul>
            <li>{t("cam.text.where")}</li>
            <li>{t("cam.text.noExport")}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
