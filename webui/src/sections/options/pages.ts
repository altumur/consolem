import type { MessageKey } from "../../core/i18n/languages";
import { hasProfile, type System } from "../../core/kinds/system";
import type { IconName } from "../../ui/Icon";

export type PageId = "region" | "keep" | "alarm" | "ptz" | "sec" | "ntp" | "export" | "mail" | "maps" | "lic";
interface Page {
  id: PageId;
  group: "place" | "domain" | "license";
  icon: IconName;
  /** Профили, без которых страницы нет */
  needs?: readonly string[];
  operations?: readonly string[];
}
const PAGES: readonly Page[] = [
  { id: "region", group: "place", icon: "sun-moon" },
  { id: "keep", group: "domain", icon: "database", needs: ["vms.domain.storage/1"] },
  { id: "alarm", group: "domain", icon: "siren", needs: ["vms.camera/1", "vms.domain.alarms/1"] },
  { id: "ptz", group: "domain", icon: "move", needs: ["vms.ptz/1", "vms.domain.ptz/1"] },
  { id: "sec", group: "domain", icon: "shield-check" },
  { id: "ntp", group: "domain", icon: "clock", needs: ["vms.domain.time/1"] },
  {
    id: "export",
    group: "domain",
    icon: "file-text",
    needs: ["vms.domain.export/1"],
    operations: ["listExports"],
  },
  { id: "mail", group: "domain", icon: "mail" },
  { id: "maps", group: "domain", icon: "layout-grid", needs: ["vms.camera/1", "vms.domain.maps/1"] },
  { id: "lic", group: "license", icon: "id-card", operations: ["listLicenses"] },
];

export const pageLabel = (id: PageId): MessageKey => `opt.page.${id}`;

export const pagesOf = ({ kinds, can }: Pick<System, "kinds" | "can">): readonly Page[] =>
  PAGES.filter(
    ({ needs = [], operations = [] }) => needs.every((p) => hasProfile(kinds, p)) && operations.every((o) => can(o)),
  );
