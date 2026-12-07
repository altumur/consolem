import { useId } from "react";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { RefField } from "../../../form/RefField";
import type { FieldSchema } from "../../../form/schema";
import { Button } from "../../../ui/Button";
import { eventOptions } from "../catalog";
import { IconButton } from "../parts";
import { GroupedSelect } from "./GroupedSelect";

interface EndEvent {
  event: string;
  deviceId?: string;
}
const MAX = 8;
const isEvent = (v: unknown): v is EndEvent => typeof v === "object" && v !== null && "event" in v;

interface Props {
  schema: FieldSchema;
  value: unknown;
  onChange: (value: EndEvent[] | undefined) => void;
}
/** События, на которых действие кончается. Объект не выбран — сам объект действия. */
export function EndEvents({ schema, value, onChange }: Props) {
  const t = useT();
  const text = useText();
  const id = useId();
  const { kinds } = useSystem();
  const options = eventOptions(kinds);
  const list = Array.isArray(value) ? value.filter(isEvent) : [];
  const set = (next: EndEvent[]) => onChange(next.length ? next : undefined);
  const label = (n: number) => t("rules.endEventN", { n });
  return (
    <div className="sf-wide">
      <label>{text(schema["x-label"])}</label>
      {list.map((x, i) => (
        <div className="rl-row" key={i}>
          <div className="rl-f">
            <GroupedSelect
              label={label(i + 1)}
              value={x.event}
              unknown={x.event}
              options={options.map((o) => ({ id: o.event.id, label: text(o.event.label), group: text(o.group) }))}
              onChange={(event) => set(list.with(i, { ...x, event }))}
            />
          </div>
          <div className="rl-f">
            <RefField
              id={`${id}${i}`}
              schema={{ "x-ref": { kinds: options.find((o) => o.event.id === x.event)?.kinds ?? [] } }}
              value={x.deviceId ? [x.deviceId] : []}
              multiple={false}
              bad={false}
              self={null}
              onChange={([uid]) => set(list.with(i, { event: x.event, ...(uid && { deviceId: uid }) }))}
            />
          </div>
          <IconButton icon="x" label={t("rules.remove")} onClick={() => set(list.toSpliced(i, 1))} />
        </div>
      ))}
      <Button
        small
        disabled={list.length >= MAX || !options[0]}
        onClick={() => set([...list, { event: options[0]?.event.id ?? "" }])}
      >
        {t("rules.addEvent")}
      </Button>
    </div>
  );
}
