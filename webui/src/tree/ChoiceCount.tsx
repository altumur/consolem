import { Icon } from "../ui/Icon";

/** Конец строки выбора: число и галочка. */
export function ChoiceCount({ n, on }: { n: string; on: boolean }) {
  return (
    <>
      <span className="filt-status-cnt">{n}</span>
      <span className="status-tick" aria-hidden="true">
        {on && <Icon name="check" />}
      </span>
    </>
  );
}
