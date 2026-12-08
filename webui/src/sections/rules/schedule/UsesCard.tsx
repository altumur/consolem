import { Fragment } from "react";
import { useT } from "../../../core/i18n/I18n";
import { Card } from "../parts";
import { useLists } from "../queries";
import { usePage } from "../view";
import { usesOf } from "./uses";

/** «Где используется»; в окне — без ссылок. */
export function UsesCard({ id, links = false }: { id: string; links?: boolean }) {
  const t = useT();
  const { rules, modes } = useLists();
  const { open } = usePage();
  const uses = usesOf(id, rules, modes);
  return (
    <Card title={t("rules.uses")}>
      {(["mode", "rule"] as const).map((type) => {
        const list = uses.filter((u) => u.type === type);
        if (!list.length) return null;
        return (
          <div className="sch-use" key={type}>
            <b>{t(`rules.uses.${type}`)}</b>:{" "}
            {list.map((u, i) => (
              <Fragment key={u.id}>
                {i > 0 && ", "}
                {links ? (
                  <button
                    type="button"
                    className="lk"
                    onClick={() => open(type === "mode" ? { type: "modes" } : { type: "rule", id: u.id })}
                  >
                    {u.name}
                  </button>
                ) : (
                  `«${u.name}»`
                )}
              </Fragment>
            ))}
          </div>
        );
      })}
      <p className="sub">{t(uses.length ? "rules.uses.hint" : "rules.uses.none")}</p>
    </Card>
  );
}
