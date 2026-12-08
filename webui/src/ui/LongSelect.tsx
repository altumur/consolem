import { Combobox } from "@base-ui/react/combobox";
import { useEffect, useState } from "react";
import { useT } from "../core/i18n/I18n";
import { Marked } from "./Marked";
import { matches } from "./pages";

const LONG = 8;
interface Choice {
  value: string;
  label: string;
  group: string;
  /** Ещё слова для поиска, через | */
  find: string;
  disabled: boolean;
}
interface Opened {
  select: HTMLSelectElement;
  /** С этой буквы начали искать */
  typed: string;
}

// На сенсорном экране удобнее системный список
const isLong = (el: EventTarget | null): el is HTMLSelectElement =>
  el instanceof HTMLSelectElement &&
  !el.multiple &&
  !el.matches(":disabled") &&
  !matchMedia("(pointer: coarse)").matches &&
  [...el.options].filter((o) => o.value !== "").length >= LONG;

/** Список <select> из восьми пунктов и больше открывается с поиском. Сам <select> остаётся на месте и хранит выбор. */
export function LongSelects() {
  const [opened, setOpened] = useState<Opened | null>(null);
  useEffect(() => {
    const press = (e: MouseEvent) => {
      if (e.button !== 0 || !isLong(e.target)) return;
      const select = e.target;
      e.preventDefault();
      select.focus();
      setOpened((was) => (was?.select === select ? null : { select, typed: "" }));
    };
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !isLong(e.target)) return;
      const letter = e.key.length === 1 && e.key !== " ";
      if (!letter && !["ArrowDown", "ArrowUp", "Enter", " ", "F4"].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      setOpened({ select: e.target, typed: letter ? e.key : "" });
    };
    document.addEventListener("mousedown", press, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("mousedown", press, true);
      document.removeEventListener("keydown", key, true);
    };
  }, []);
  return opened && <Finder {...opened} onClose={() => setOpened(null)} />;
}

function choose(select: HTMLSelectElement, value: string) {
  if (select.value === value) return;
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

function Finder({ select, typed, onClose }: Opened & { onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState(typed);
  const all = [...select.options]
    .filter((o) => !o.hidden)
    .map((o): Choice => {
      const group = o.parentElement instanceof HTMLOptGroupElement ? o.parentElement.label : "";
      return { value: o.value, label: o.label, group, find: o.dataset["find"] ?? "", disabled: o.disabled };
    });
  const shown = all.filter((o) => matches(q.trim(), o.label, o.group, o.find));
  const groups = [...new Set(shown.map((o) => o.group))];
  const count = (list: readonly Choice[]) => list.filter((o) => o.value !== "").length;
  const close = () => {
    onClose();
    select.focus({ preventScroll: true });
  };
  const pick = (choice: Choice | null) => {
    if (choice) choose(select, choice.value);
    close();
  };
  return (
    <Combobox.Root
      open
      items={all}
      filteredItems={shown}
      value={all.find((o) => o.value === select.value) ?? null}
      isItemEqualToValue={(a, b) => a.value === b.value}
      itemToStringLabel={(o) => o.label}
      inputValue={q}
      onInputValueChange={(text, { reason }) => {
        if (reason === "input-change" || reason === "input-clear") setQ(text);
      }}
      autoHighlight
      onOpenChange={(open, { event }) => {
        // Нажатие на сам список закроет его обработчик выше
        if (!open && event.target !== select) close();
      }}
      onValueChange={pick}
    >
      {/* Внутри окна, из которого открыт: иначе оно сочтёт нажатие чужим и закроется */}
      <Combobox.Portal container={select.closest<HTMLElement>("[role=dialog]") ?? document.body}>
        <Combobox.Positioner
          anchor={select}
          align="start"
          sideOffset={4}
          positionMethod="fixed"
          style={{ zIndex: 20000 }}
        >
          <Combobox.Popup
            className="cbx"
            aria-label={select.ariaLabel ?? select.labels[0]?.textContent}
            finalFocus={false}
            style={{ position: "static", width: "max(320px, var(--anchor-width))", maxHeight: 380 }}
            onKeyDown={(e) => {
              // Esc закрывает список, а не окно под ним
              if (e.key !== "Escape") return;
              e.stopPropagation();
              close();
            }}
          >
            <Combobox.Input className="cbx-q" placeholder={t("ui.searchInList")} />
            <Combobox.List className="cbx-l">
              {groups.map((group) => (
                <Combobox.Group key={group}>
                  {group && (
                    <Combobox.GroupLabel className="cbx-g">
                      <Marked text={group} q={q} />
                    </Combobox.GroupLabel>
                  )}
                  {shown
                    .filter((o) => o.group === group)
                    .map((o) => (
                      <Combobox.Item
                        key={o.value}
                        value={o}
                        disabled={o.disabled}
                        className={({ highlighted }) => (highlighted ? "cbx-o act" : "cbx-o")}
                      >
                        <Marked text={o.label} q={q} />
                        <Why choice={o} q={q} />
                      </Combobox.Item>
                    ))}
                </Combobox.Group>
              ))}
            </Combobox.List>
            {!shown.length && <div className="cbx-none">{t("common.nothing")}</div>}
            {q.trim() !== "" && (
              <Combobox.Status className="cbx-n">
                {t("ui.shownOf", { n: count(shown), total: count(all) })}
              </Combobox.Status>
            )}
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

/** Пункт нашёлся не по своему имени: каким словом. */
function Why({ choice: { label, group, find }, q }: { choice: Choice; q: string }) {
  const t = useT();
  const word = q.trim() && !matches(q.trim(), label, group) && find.split("|").find((w) => matches(q.trim(), w));
  if (!word) return null;
  return (
    <>
      {" "}
      <small className="cbx-why">
        {t("ui.hasValue")} «<Marked text={word} q={q} />»
      </small>
    </>
  );
}
