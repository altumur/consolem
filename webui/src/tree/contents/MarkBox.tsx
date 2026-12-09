import { useMark, useSelection } from "../selection";

/** Галочка всех строк на экране; отмечена часть — черта. */
export function MarkBox({ ids, label, title = label }: { ids: readonly string[]; label: string; title?: string }) {
  const mark = useMark();
  const marked = useSelection((s) => s.ids);
  const n = ids.filter((id) => marked.has(id)).length;
  const full = n > 0 && n === ids.length;
  return (
    <input
      type="checkbox"
      className="ts-chk"
      title={title}
      aria-label={label}
      disabled={!ids.length}
      checked={full}
      ref={(el) => {
        if (el) el.indeterminate = n > 0 && !full;
      }}
      onChange={() => mark(ids, !full)}
    />
  );
}
