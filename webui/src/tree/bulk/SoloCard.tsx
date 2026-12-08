import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Menu } from "../../ui/Menu";
import { useKindNames } from "../contents/useKindNames";
import { soloOf, tally } from "./scopeOf";
import type { SoloActions } from "./useSolo";

const b = (parts: ReactNode[]) => <b>{parts}</b>;

/** Хранилища, серверы, папки: почему общих полей нет и что можно сделать вместе. */
export function SoloCard({ units, only, actions }: { units: readonly Unit[]; only: boolean; actions: SoloActions }) {
  const t = useT();
  const system = useSystem();
  const kindName = useKindNames();
  const { cameras, renamed, found, excluded, removed } = actions;
  const archives = units.every((u) => soloOf(system, u.kind) === "archive");
  return (
    <Card title={t(only ? "bulk.solo.only" : "bulk.solo.part")}>
      <ul className="bk-miss">
        {tally(units, (u) => u.kind).map(([kind, n]) => {
          const code = soloOf(system, kind);
          return (
            code && (
              <li key={kind}>
                <FormattedMessage
                  id="bulk.solo.why"
                  values={{ kind: kindName(kind), n, why: t(`bulk.solo.${code}`), b }}
                />
              </li>
            )
          );
        })}
      </ul>
      <p className="sub">{t("bulk.solo.note")}</p>
      <div className="bk-keep">
        {cameras.length > 0 && (
          <Button small title={t("bulk.solo.camerasHint")} onClick={actions.markCameras}>
            {t(archives ? "bulk.solo.archiveCameras" : "bulk.solo.cameras", { n: cameras.length })}
          </Button>
        )}
        {renamed.length > 0 && (
          <Button small onClick={actions.rename}>
            {renamed.length < units.length
              ? t("bulk.menu.count", { label: t("bulk.solo.rename"), n: renamed.length })
              : t("bulk.solo.rename")}
          </Button>
        )}
        {found.length > 0 && (
          <Menu
            button={
              <Button small primary>
                {t("bulk.solo.accept", { n: found.length })}
              </Button>
            }
            items={actions.domains}
          />
        )}
        {excluded.length > 0 && (
          <Button small onClick={actions.exclude}>
            {t("bulk.solo.exclude", { n: excluded.length })}
          </Button>
        )}
        {removed.length > 0 && (
          <Button small danger onClick={actions.remove}>
            {t("bulk.solo.delete", { n: removed.length })}
          </Button>
        )}
      </div>
    </Card>
  );
}
