import { useDomainChoice } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { useAccess } from "./AccessProvider";
import { List } from "./List";
import { Card, ListPage } from "./Page";
import { useGo } from "./useGo";
import { useWords } from "./useWords";

export function FoldersPage() {
  const t = useT();
  const go = useGo();
  const words = useWords();
  const domain = useDomainChoice();
  const { world } = useAccess();
  return (
    <ListPage at="folders">
      <Card title={t("access.folders")}>
        <List
          items={[...world.folders.values()].filter((f) => !domain || f.domain === domain)}
          text={(f) => [f.name, world.folders.get(f.domain)?.name]}
          placeholder={t("access.findFolder")}
          empty={t("access.noFolders")}
          row={(f) => (
            <button key={f.id} type="button" className="it" onClick={() => go(`grp:${f.id}`)}>
              <span style={{ paddingInlineStart: f.depth * 16 }}>
                <Icon name={f.parent === null ? "house" : "folder"} />
              </span>
              <span>{words.place(f.id)}</span>
            </button>
          )}
        />
      </Card>
    </ListPage>
  );
}
