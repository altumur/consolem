import { useText } from "../../../core/i18n/useText";
import type { EventOption } from "../catalog";
import type { RuleWords } from "../words";
import { GroupedSelect } from "./GroupedSelect";

interface Props {
  label: string;
  value: string;
  unknown: string;
  words: RuleWords;
  onPick: (o: EventOption) => void;
}
/** Вид события. Поиск в списке находит событие и по значениям его полей. */
export function EventSelect({ words, onPick, ...rest }: Props) {
  const text = useText();
  return (
    <GroupedSelect
      {...rest}
      options={words.events.map((o) => ({
        id: o.key,
        label: text(o.event.label),
        group: text(o.group),
        find: words.fields.find(o),
      }))}
      onChange={(key) => {
        const o = words.events.find((x) => x.key === key);
        if (o) onPick(o);
      }}
    />
  );
}
