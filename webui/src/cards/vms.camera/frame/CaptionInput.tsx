import { useRef, useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { WIDTH } from "../../../form/frame/geometry";
import { box, type Look } from "./caption";

interface Props {
  of: Look;
  maxLength: number | undefined;
  /** null — текст прежний */
  onEnd: (text: string | null) => void;
  /** Кончили клавишей: фокус — кадру */
  onLeave: () => void;
}
/** Текст надписи прямо на кадре. */
export function CaptionInput({ of, maxLength, onEnd, onLeave }: Props) {
  const t = useT();
  const [text, setText] = useState(of.text);
  const ended = useRef(false);
  // Фокус уходит и после Enter, и после Esc: второй раз кончать нечего
  const end = (result: string | null) => {
    if (!ended.current) onEnd(result);
    ended.current = true;
  };
  return (
    <input
      type="text"
      className="ot-inl"
      autoFocus
      aria-label={t("cam.text.textLabel")}
      maxLength={maxLength}
      value={text}
      style={{
        insetInlineStart: `${of.pos[0] * 100}%`,
        top: `${of.pos[1] * 100}%`,
        fontSize: `${(box(of).size / WIDTH) * 100}cqw`,
        fontFamily: of.font,
        color: of.color,
      }}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => end(text)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        end(e.key === "Enter" ? text : null);
        onLeave();
      }}
    />
  );
}
