import { Icon, type IconName } from "../../ui/Icon";
import type { Target } from "./levels";
import { useObjectKind } from "./useObjectKind";

/** Значок в строке дерева или списка. */
export const Ici = ({ name, muted = false }: { name: IconName; muted?: boolean }) => (
  <span className={muted ? "ici ici-camera" : "ici"}>
    <Icon name={name} />
  </span>
);

/** Значок объекта прав. */
export function TargetIcon({ target }: { target: Target }) {
  const { icon, muted } = useObjectKind()(target);
  return icon && <Ici name={icon} muted={muted} />;
}
