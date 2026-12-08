import { Fragment, type ReactNode } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../../core/i18n/I18n";
import type { MessageKey } from "../../../core/i18n/languages";
import { useNav } from "../../../core/nav/nav";
import type { RoleLevel } from "./levels";
import type { CameraAccess } from "./useCameraAccess";

/** Ссылка в раздел «Права». */
export function Go(props: { node: string; tab?: string; className?: string; children: ReactNode }) {
  const { node, tab, className = "lk", children } = props;
  const go = useNav((s) => s.go);
  return (
    <button
      type="button"
      className={className}
      onClick={() => go({ app: "acc", node, ...(tab && { tab }) }, { link: true })}
    >
      {children}
    </button>
  );
}

/** Вкладка роли, где это право задано */
export const ROLE_TABS = { unrestricted: "global", exception: "objects", default: "defs", folders: "groups" } as const;

/** Откуда у роли её уровень — со ссылкой туда, где он задан. */
export function SourceText({ at: { role, source }, access }: { at: RoleLevel; access: CameraAccess }) {
  const t = useT();
  const rich = useRich();
  const folder = useFolderName(access);
  if (source.from === "unrestricted") return t("cam.acc.unrestricted");
  const link = (children: ReactNode) => (
    <Go node={`role:${role.id}`} tab={ROLE_TABS[source.from]} className="lk acc-src">
      {children}
    </Go>
  );
  if (source.from !== "folders") return link(t(`cam.acc.${source.from}`));
  const { folders, via } = source;
  const links = folders.map((uid, i) => (
    <Fragment key={uid}>
      {i > 0 && ", "}
      {link(`«${folder(uid)}»`)}
    </Fragment>
  ));
  if (folders.length > 1) return rich("cam.acc.joinFolders", { names: links });
  return (
    <>
      {rich("cam.acc.folder", { name: links })}
      {folders[0] !== via && <span className="sub"> {t("cam.acc.folderVia", { via: folder(via) })}</span>}
    </>
  );
}

type Part = ReactNode | ((chunks: ReactNode[]) => ReactNode);
/** Фраза с выделением и ссылками. */
export function useRich() {
  const { formatMessage } = useIntl();
  return (id: MessageKey, values: Record<string, Part>): ReactNode =>
    formatMessage({ id }, { b: (chunks: ReactNode[]) => <b>{chunks}</b>, ...values });
}

export function useFolderName({ names }: CameraAccess) {
  const t = useT();
  return (uid: string) => {
    const at = names.get(uid);
    if (!at) return uid;
    return at.root ? t("cam.acc.root", { name: at.name }) : at.name;
  };
}
