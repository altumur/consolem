import { Autocomplete } from "@base-ui/react/autocomplete";
import { ButtonChevron } from "./Chevron";

interface Props {
  id: string;
  className: string | undefined;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}
/** Поле с вариантами: можно выбрать, можно ввести своё. */
export function Suggest({ id, className, value, options, onChange }: Props) {
  return (
    <Autocomplete.Root items={options} value={value} onValueChange={onChange} openOnInputClick limit={200}>
      <div className="combo">
        <Autocomplete.Input
          id={id}
          className={className}
          autoComplete="off"
          onFocus={(e) => e.currentTarget.select()}
        />
        <span className="combo-chev">
          <ButtonChevron />
        </span>
      </div>
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={4} style={{ zIndex: 80 }}>
          <Autocomplete.Popup className="combo-pop" style={{ position: "static", width: "var(--anchor-width)" }}>
            <Autocomplete.List>
              {(o: string) => (
                <Autocomplete.Item key={o} value={o} className={o === value ? "combo-opt cur" : "combo-opt"}>
                  {o}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
