import { useKept } from "../../core/kept";
import { type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { deviceKinds } from "../../form/add/device";
import { openAddWizard } from "../../form/add/store";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { useFolderMove } from "../FolderDialog";
import { groupId } from "../shape";
import { tasks, useTasks } from "../unitTasks";
import { itemOf, type Item } from "./items";
import { canAddFolder, NewFolderRow } from "./NewFolderRow";
import { ObjectTable } from "./ObjectTable";
import { SelectedBar } from "./SelectedBar";
import { useContents, type Source } from "./useContents";

interface Props {
  /** domain — папки домена, nofolder — объекты домена без папки */
  of: "folder" | "domain" | "nofolder";
  /** Папка или домен */
  uid: string;
  name: string;
  domainId: string;
  /** Куда ведёт «Вверх» */
  up: { node: string; tab: string } | null;
}
/** Содержимое папки, как в Проводнике. */
export function FolderContents({ of, uid, name, domainId, up }: Props) {
  const t = useT();
  const system = useSystem();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const move = useFolderMove();
  const [nested, setNested] = useKept("fld.nested", false, uid);
  const adding = useTasks((s) => s.addingIn === uid);
  const setAdding = (on: boolean) => tasks.setState({ addingIn: on ? uid : null });
  const source: Source =
    of === "nofolder"
      ? { type: "nofolder", domainId }
      : { type: "folder", id: uid, nested, ...(of === "domain" && { domainId }) };
  const read = useContents(source);
  const outside = useOutsideItem(domainId);
  const items = read.items && of === "domain" && !nested ? [...read.items, outside] : read.items;

  const goUp = () => {
    if (up) go({ ...place, app: "hw", ...up }, { link: true });
  };
  const devices = deviceKinds(system).length > 0;
  const startAdding = () => {
    setAdding(true);
    setNested(false);
  };
  const add = of !== "nofolder" && canAddFolder(system) && (
    <Button small className="fl-add-folder" onClick={startAdding}>
      <Icon name="plus" />
      {t(of === "domain" ? "contents.addFolder" : "contents.addSubfolder")}
    </Button>
  );
  const remove = async (selected: readonly Item[]) => {
    for (const folder of new Set(selected.flatMap((i) => i.at ?? [])))
      await move({ ids: selected.filter((i) => i.at === folder).map((i) => i.node.id), how: "remove" }, folder);
    read.retry();
  };

  if (read.error && !items?.length)
    return (
      <Empty title={t("contents.failed")}>
        <button type="button" className="lk" onClick={read.retry}>
          {t("common.retry")}
        </button>
      </Empty>
    );
  if (!items)
    return (
      <div className="card">
        <div className="cb sub">{t("common.loading")}</div>
      </div>
    );
  if (!items.length && !read.more && !adding && !nested)
    return of === "nofolder" ? (
      <Empty title={t("contents.noneOutside")} />
    ) : (
      <>
        <Empty title={t("contents.emptyFolder")}>
          <p className="sub">{t("contents.emptyHint")}</p>
          <div className="fl-empty-act">
            {devices && (
              <Button small primary onClick={() => openAddWizard({ domainId, folderId: uid })}>
                <Icon name="plus" />
                {t("addto.intoFolder")}
              </Button>
            )}
            {add}
          </div>
        </Empty>
        <p className="sub fl-hint">{t("contents.hint")}</p>
      </>
    );
  return (
    <>
      <div
        className="card"
        id="flCard"
        onKeyDown={(e) => {
          if (e.key !== "Backspace" || e.target instanceof HTMLInputElement) return;
          e.preventDefault();
          goUp();
        }}
      >
        <div className="cb">
          <ObjectTable
            uid={uid}
            items={items}
            name={name}
            more={read.more}
            busy={read.busy}
            nestedIn={nested ? (of === "domain" ? "" : uid) : null}
            tools={(save) => (
              <>
                {of !== "nofolder" && (
                  <label className="fl-nested" title={t("contents.nestedHint")}>
                    <input type="checkbox" checked={nested} onChange={() => setNested(!nested)} />
                    <span>{t(of === "domain" ? "contents.nestedAll" : "contents.nested")}</span>
                  </label>
                )}
                {save}
                {add}
              </>
            )}
            first={
              adding && (
                <NewFolderRow
                  parentId={of === "domain" ? null : uid}
                  domainId={domainId}
                  onClose={() => setAdding(false)}
                />
              )
            }
            bar={(selected) => <SelectedBar selected={selected} of={of} onRemove={(list) => void remove(list)} />}
          />
        </div>
      </div>
      <p className="sub fl-hint">{t(of === "nofolder" ? "contents.outsideHint" : "contents.hint")}</p>
    </>
  );
}

/** Строка «Без папки» в корне домена. */
function useOutsideItem(domainId: string): Item {
  const t = useT();
  const node = {
    id: groupId("nofolder", domainId),
    kind: "nofolder",
    name: t("tree.group.nofolder"),
    parentId: domainId,
    hasChildren: true,
    group: true,
  };
  return itemOf(node, true, null, { kind: () => "", server: () => "" });
}

function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card" id="flCard">
      <div className="cb fl-empty">
        <span className="fl-empty-ic">
          <Icon name="folder-open" size={28} />
        </span>
        <b>{title}</b>
        {children}
      </div>
    </div>
  );
}
