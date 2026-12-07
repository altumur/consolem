import { useState } from "react";
import { toggleFavorite, useFavorites } from "../core/favorites";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import { useNames } from "../form/RefField";
import { Chevron } from "../ui/Chevron";
import { Icon } from "../ui/Icon";

/** Избранное под деревом. */
export function Favorites() {
  const t = useT();
  const list = useFavorites();
  const go = useNav((s) => s.go);
  const node = useNav((s) => s.place.node);
  const [open, setOpen] = useState(true);
  const names = useNames(open ? list.map((f) => f.id) : []);
  if (!list.length) return null;
  return (
    <div className="fav-wrap">
      <div className={open ? "fav-panel open" : "fav-panel"}>
        <button
          type="button"
          className="fav-panel-head"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
          }}
        >
          <span className="tw">
            <Chevron open={open} />
          </span>
          <span className="fav-star" aria-hidden="true">
            <Icon name="star" />
          </span>
          <span className="nm">{t("tree.favorites")}</span>
          <span className="cnt">{list.length}</span>
        </button>
        {open && (
          <div className="fav-panel-list">
            {list.map((f) => {
              const name = names.get(f.id) ?? f.name;
              return (
                <div key={f.id} className={f.id === node ? "n fav-row on" : "n fav-row"}>
                  <span className="tw" />
                  <button
                    type="button"
                    className="nm lk"
                    style={{ textAlign: "start", color: "inherit" }}
                    onClick={() => {
                      go({ app: "hw", node: f.id, slice: f.slice }, { link: true });
                    }}
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    className="n-fav on"
                    aria-label={t("tree.menu.unstarName", { name })}
                    title={t("tree.menu.unstar")}
                    onClick={() => {
                      toggleFavorite(f);
                    }}
                  >
                    <Icon name="star" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
