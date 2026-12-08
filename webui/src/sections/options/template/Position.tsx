import { useT } from "../../../core/i18n/I18n";
import { toast } from "../../../ui/toasts";
import { Input } from "../Input";
import { boxOf, BOXES, isBox, withBox, type BoxId } from "./model";
import type { Editing } from "./useTemplate";

const SIDES = ["left", "top", "right", "bottom"] as const;

/** Место блока числами. */
export function Position({
  editing,
  selected,
  onSelect,
}: {
  editing: Editing;
  selected: BoxId;
  onSelect: (id: BoxId) => void;
}) {
  const t = useT();
  const box = boxOf(editing.now, selected);
  return (
    <div className="xp-pos">
      <div className="xp-nums">
        <label className="xp-pn">
          <span>{t("tpl.what")}</span>
          <select
            value={selected}
            onChange={(e) => {
              const id = BOXES.find((b) => b === e.target.value);
              if (id) onSelect(id);
            }}
          >
            {BOXES.map((id) => (
              <option key={id} value={id}>
                {t(`tpl.box.${id}`)}
              </option>
            ))}
          </select>
        </label>
        {SIDES.map((side) => (
          <label key={side} className="xp-pn">
            <span>{t(`tpl.side.${side}`)}</span>
            <Input
              type="number"
              min={0}
              max={100}
              value={String(box[side])}
              onDone={(v, back) => {
                const next = { ...box, [side]: Number(v) };
                if (v !== "" && isBox(next)) editing.set(withBox(editing.now, selected, next));
                else {
                  back();
                  toast(t("tpl.badBox"));
                }
              }}
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        className="lk lk-act xp-def"
        onClick={() => {
          editing.set({ ...editing.now, blocks: editing.initial.blocks });
        }}
      >
        {t("tpl.initialBlocks")}
      </button>
      <p className="xp-sr" aria-live="polite">
        {t("tpl.position", { x: t(`tpl.box.${selected}`), ...box })}
      </p>
      <p className="sub xp-howto">
        {t(selected === "watermark" ? "tpl.ofFrame" : "tpl.ofPage")} {t("tpl.howTo")}
      </p>
    </div>
  );
}
