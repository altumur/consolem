import { Autocomplete } from "@base-ui/react/autocomplete";
import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { ButtonChevron } from "./Chevron";
import { Marked } from "./Marked";

export interface ComboOption {
  value: string;
  label: string;
  /** Вторая строка */
  sub?: string;
}
interface Props {
  id?: string;
  /** Подпись, когда рядом её нет */
  label?: string;
  value: string;
  options: readonly ComboOption[];
  onChange: (value: string) => void;
  className?: string | undefined;
  /** Можно оставить своё значение, которого нет в списке */
  free?: boolean;
  /** Enter берёт первое подходящее */
  first?: boolean;
  autoFocus?: boolean;
  disabled?: boolean | undefined;
  invalid?: boolean;
  placeholder?: string | undefined;
  /** Что набрали: список ищет сервер */
  onType?: (text: string) => void;
  /** Почему список пуст */
  none?: string;
}
const MAX = 100;
/** Без точек и знаков над буквами */
const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

function search(options: readonly ComboOption[], q: string): readonly ComboOption[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  const [start] = words;
  if (start === undefined) return options;
  const rank = ({ label }: ComboOption) =>
    plain(label) === plain(q).trim() ? 0 : plain(label).startsWith(start) ? 1 : 2;
  return options
    .filter(({ label, sub = "" }) => words.every((w) => plain(`${label} ${sub}`).includes(w)))
    .sort((a, b) => rank(a) - rank(b));
}

/** Длинный список: вводят часть имени и выбирают. */
export function Combo(props: Props) {
  const { id, value, options, onChange, className, free, first = true, disabled, invalid, placeholder, none } = props;
  const t = useT();
  // Стрелкой или мышью уже выбирают: подсветка ушла с текущего
  const [moved, setMoved] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const label = options.find((o) => o.value === value)?.label ?? (free ? value : "");
  const q = typed ?? "";
  const all = search(options, q);
  // Текущее значение за первыми MAX — первым в списке, как в старой: его видно и с ним сравнивают
  const at = q ? -1 : all.findIndex((o) => o.value === value);
  const cur = at >= MAX ? all[at] : undefined;
  const found = cur ? [cur, ...all.slice(0, at), ...all.slice(at + 1)] : all;
  const type = (text: string | null) => {
    setTyped(text);
    props.onType?.(text ?? "");
  };
  const pick = (next: string) => {
    type(null);
    if (next !== value) onChange(next);
  };
  // Что осталось в поле, когда из него ушли: своё значение или прежний выбор
  const settle = () => {
    if (typed === null) return;
    const text = typed.trim();
    if (!free || text === label) type(null);
    else pick(options.find((o) => plain(o.label) === plain(text))?.value ?? text);
  };
  return (
    <Autocomplete.Root
      items={found.slice(0, MAX)}
      filter={null}
      itemToStringValue={(o: ComboOption) => o.label}
      value={typed ?? label}
      onValueChange={(text, { reason }) => type(reason === "input-change" || reason === "input-clear" ? text : null)}
      onItemHighlighted={(_, { reason }) => {
        if (reason !== "none") setMoved(true);
      }}
      onOpenChange={(open, { reason }) => {
        setMoved(false);
        if (!open && reason === "escape-key") type(null);
      }}
      openOnInputClick
      autoHighlight={first && q !== ""}
      disabled={disabled}
    >
      <span className="combo">
        <Autocomplete.Input
          id={id}
          aria-label={props.label}
          className={className}
          autoComplete="off"
          spellCheck={false}
          autoFocus={props.autoFocus}
          title={label}
          aria-invalid={invalid ? true : undefined}
          placeholder={placeholder || t("combo.type")}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={settle}
        />
        <span className="combo-chev" aria-hidden>
          <ButtonChevron />
        </span>
      </span>
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={4} align="start" style={{ zIndex: 80 }}>
          <Autocomplete.Popup
            className="combo-pop"
            style={{
              position: "static",
              maxHeight: "min(300px, var(--available-height))",
              width: "max(var(--anchor-width), 280px)",
            }}
          >
            <Autocomplete.List>
              {(o: ComboOption) => (
                <Autocomplete.Item
                  key={o.value}
                  value={o}
                  className={({ highlighted }) =>
                    ["combo-opt", (highlighted || (o.value === value && !moved)) && "on", o.value === value && "cur"]
                      .filter(Boolean)
                      .join(" ")
                  }
                  onClick={() => pick(o.value)}
                >
                  <Marked text={o.label} q={q} />
                  {o.sub && (
                    <span className="combo-sub">
                      <Marked text={o.sub} q={q} />
                    </span>
                  )}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
            {!found.length && (
              <div className="combo-note">{free && q ? t("combo.own") : (!q && none) || t("combo.none")}</div>
            )}
            {found.length > MAX && <div className="combo-note">{t("combo.more", { n: MAX, total: found.length })}</div>}
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
