import { useCallback } from "react";
import { toggleFavorite } from "../core/favorites";
import { useT } from "../core/i18n/I18n";
import { toast } from "../ui/toasts";

/** Добавить объект в избранное или убрать, с уведомлением. */
export function useStar() {
  const t = useT();
  return useCallback(
    (favorite: Parameters<typeof toggleFavorite>[0]) => {
      const added = toggleFavorite(favorite);
      toast(t(added ? "tree.starAdded" : "tree.starRemoved", { name: favorite.name }));
    },
    [t],
  );
}
