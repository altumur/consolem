import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import type { Item } from "../contents/items";
import { countKinds, soloOf } from "./solo";

export interface SoloAction {
  id: string;
  label: string;
  danger?: boolean;
  primary?: boolean;
  run: () => void;
}
/** Серверы, папки, хранилища: почему полей нет и что можно сделать вместе. */
export function SoloCard({
  solo,
  only,
  actions,
}: {
  solo: readonly Item[];
  only: boolean;
  actions: readonly SoloAction[];
}) {
  const t = useT();
  return (
    <Card title={t(only ? "bulk.solo.title" : "bulk.solo.out")}>
      <ul className="bk-miss">
        {countKinds(solo).map(({ item, n }) => {
          const kind = soloOf(item.node);
          return (
            <li key={item.kind}>
              <b>{kind ? t(`bulk.soloMany.${kind}`) : item.kindName}</b> ({n}) — {kind && t(`bulk.why.${kind}`)}
            </li>
          );
        })}
      </ul>
      <p className="sub">{t("bulk.solo.where")}</p>
      <div className="bk-keep">
        {actions.map(({ id, label, danger = false, primary = false, run }) => (
          <Button key={id} small danger={danger} primary={primary} onClick={run}>
            {label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
