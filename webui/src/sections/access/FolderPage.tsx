import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { useAccess } from "./AccessProvider";
import { chain, type Folder } from "./levels";
import { List } from "./List";
import { Matrix } from "./Matrix";
import { Card, Page } from "./Page";
import { useTargets } from "./targets";
import { TargetIcon } from "./Ici";
import { useGo } from "./useGo";
import { useObjectKind } from "./useObjectKind";
import { useWords } from "./useWords";

const TABS = ["rights", "members"] as const;

/** Папка: права всех ролей на неё и её состав. */
export function FolderPage({ folder }: { folder: Folder }) {
  const t = useT();
  const go = useGo();
  const words = useWords();
  const leave = useNav((s) => s.go);
  const at = useNav((s) => s.place.tab);
  const { state, world, isMine } = useAccess();
  const tab = TABS.find((x) => x === at) ?? "rights";
  const root = folder.parent === null;
  const above = chain(world.folders, folder.id).slice(1).reverse();
  return (
    <Page
      crumbs={[["", t("rail.access")], ...above.map((id) => [`grp:${id}`, world.folders.get(id)?.name] as const)]}
      crumbsOpen
      icon={<Icon name={root ? "house" : "folder"} size={22} />}
      title={words.place(folder.id)}
      sub={root ? t("access.rootSub") : t("access.folderSub", { domain: world.folders.get(folder.domain)?.name ?? "" })}
      tab={tab}
      tabs={TABS.map((id) => ({ id, label: t(`access.folderTab.${id}`) }))}
      onTab={(id) => go(`grp:${folder.id}`, id, false)}
      actions={
        !root && (
          <Button small onClick={() => leave({ app: "hw", node: folder.id }, { link: true })}>
            {t("access.openInHardware")}
          </Button>
        )
      }
    >
      {tab === "rights" ? (
        <Card title={t("access.folderRights")}>
          <Matrix
            first={t("access.role")}
            inFolder
            rows={state.roles.map((role) => ({
              key: role.id,
              role,
              folder: folder.id,
              label: isMine(role.id) ? `${role.name} · ${t("access.mineRole")}` : role.name,
              depth: 0,
              locked: isMine(role.id) || role.global.unr,
            }))}
          />
        </Card>
      ) : (
        <Contents folder={folder} />
      )}
    </Page>
  );
}

function Contents({ folder }: { folder: Folder }) {
  const t = useT();
  const words = useWords();
  const leave = useNav((s) => s.go);
  const kindOf = useObjectKind();
  const { world } = useAccess();
  const targets = useTargets();
  const root = folder.parent === null;
  const inside = (id: string) => (root ? world.folders.get(id)?.domain === folder.id : id === folder.id);
  return (
    <>
      <div className="nt">{t(root ? "access.rootNote" : "access.folderNote")}</div>
      <Card title={t("access.folderObjects")}>
        {targets ? (
          <List
            name={`acc:folder:${folder.id}`}
            items={targets.filter((x) => x.folders.some(inside))}
            text={(x) => [x.name, kindOf(x).name]}
            unit="access.unit.objects"
            placeholder={t("access.findObject")}
            empty={t("access.folderEmpty")}
            row={(x) => {
              const also = x.folders.filter((id) => id !== folder.id && world.folders.get(id)?.parent);
              return (
                <button
                  key={x.id}
                  type="button"
                  className="it"
                  style={{ textAlign: "start", width: "100%" }}
                  onClick={() =>
                    leave({ app: "hw", node: x.id, tab: x.classes.includes("cam") ? "acc" : "gen" }, { link: true })
                  }
                >
                  <span>
                    <TargetIcon target={x} />
                  </span>
                  <span>
                    {x.name}
                    <small>
                      {kindOf(x).name}
                      {also.length > 0 && ` · ${t("access.alsoIn", { list: also.map(words.place).join(", ") })}`}
                    </small>
                  </span>
                </button>
              );
            }}
          />
        ) : (
          <p className="sub">{t("common.loading")}</p>
        )}
      </Card>
    </>
  );
}
