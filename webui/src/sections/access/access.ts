import type { SectionScreen } from "../../core/kinds/section";
import { lazyPart } from "../../ui/lazyPart";
import type { Snapshot } from "./data";

export const access: SectionScreen = {
  Aside: lazyPart(async () => (await import("./Aside")).Aside),
  Main: lazyPart(async () => (await import("./Main")).Main),
  filters: true,
  finds: (_, t, client) => {
    // Права читает сам раздел: до него искать не в чем
    const state = client.getQueryData<Snapshot>(["access"])?.state;
    if (!state) return [];
    const place = (type: string, id: string) => ({ app: "acc", node: `${type}:${id}` });
    return [
      ...state.roles.map(({ id, name }) => ({
        mark: t("search.mark.role"),
        title: name,
        sub: t("search.roleSub", { n: state.users.filter((u) => u.roleIds.includes(id)).length }),
        place: place("role", id),
      })),
      ...state.users.map(({ id, login, name }) => ({
        mark: t("search.mark.user"),
        title: login,
        sub: name,
        place: place("user", id),
      })),
      ...state.groups.map(({ id, name, source, memberIds }) => ({
        mark: t("search.mark.group"),
        title: name,
        sub: t(source ? "search.groupCatalog" : "search.groupManual", { n: memberIds.length }),
        place: place("ug", id),
      })),
      ...state.catalogs.map(({ id, name, host }) => ({
        mark: t("search.mark.catalog"),
        title: name,
        sub: host,
        place: place("cat", id),
      })),
    ];
  },
};
