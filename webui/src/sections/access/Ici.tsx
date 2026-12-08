import { Icon, type IconName } from "../../ui/Icon";

/** Значок в строке дерева или списка. */
export const Ici = ({ name }: { name: IconName }) => (
  <span className="ici">
    <Icon name={name} />
  </span>
);
