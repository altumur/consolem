import { useT } from "../core/i18n/I18n";
import { Icon } from "./Icon";
import { toast } from "./toasts";

/** Значение, которое копируется щелчком. */
export function CopyChip({ value, what }: { value: string; /** Что копируют, в винительном */ what?: string }) {
  const t = useT();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast(t("ui.copied", { value }));
    } catch {
      toast(t("tree.menu.notCopied"));
    }
  };
  return (
    <button
      type="button"
      className="cp"
      title={what ? t("ui.copyWhat", { what }) : t("ui.copy")}
      onClick={(e) => {
        e.stopPropagation();
        void copy();
      }}
    >
      <span className="cp-val">{value}</span>
      <span className="cp-ic">
        <Icon name="copy" size={16} />
      </span>
    </button>
  );
}
