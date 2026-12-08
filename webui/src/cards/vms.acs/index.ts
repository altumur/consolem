import type { ProfileCard } from "../../core/kinds/card";
import { ControllerCard } from "./ControllerCard";
import { ElementCard } from "./ElementCard";

const isElement = (properties: Record<string, unknown>) => properties["model"] !== undefined;

/** Порядок важен: контроллер, потом его части, среди них — реле. Зоны СКУД показывает форма по схеме. */
export const acsCards: ProfileCard[] = [
  {
    for: "kind:acfa",
    tabs: () => [
      { id: "gen", label: "acs.tab.gen" },
      { id: "kids", label: "acs.tab.kids" },
    ],
    Card: ControllerCard,
  },
  ...["vms.acs/1", "kind:relay"].map((profile): ProfileCard => ({
    for: profile,
    tabs: ({ properties }) => (isElement(properties) ? [{ id: "gen", label: "card.main" }] : []),
    Card: ElementCard,
  })),
];
