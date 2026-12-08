import { useQuery } from "@tanstack/react-query";
import { Fragment, type ReactNode } from "react";
import { listAccessCellHistory } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useAccess } from "./AccessProvider";
import { flashAt } from "./flash";
import { folderLevel, type Level } from "./levels";
import { roleOf, type AccessRole } from "./model";
import { useGo } from "./useGo";
import { useRich } from "./useRich";
import { useMoment, useWords } from "./useWords";

/** Переход к месту, где задано значение. */
function useSource() {
  const go = useGo();
  return {
    folder: (roleId: string, folder: string, cls: string, inFolder = false) => {
      if (inFolder) go(`grp:${folder}`, "rights");
      else go(`role:${roleId}`, "groups");
      flashAt(`cell|${roleId}|${folder}|${cls}`);
    },
    object: (roleId: string, object: string) => {
      go(`role:${roleId}`, "objects");
      flashAt(`obj|${roleId}|${object}`);
    },
    byDefault: (roleId: string, cls: string) => {
      go(`role:${roleId}`, "defs");
      flashAt(`def|${roleId}|${cls}`);
    },
  };
}
interface CellAt {
  role: AccessRole;
  folder: string;
}
/** Пункт меню ячейки: откуда значение или где ещё эта настройка. */
export function useSourceLink(inFolder: boolean) {
  const t = useT();
  const words = useWords();
  const source = useSource();
  const { world } = useAccess();
  return ({ role, folder }: CellAt, cls: string) => {
    if (role.folderAccess[folder]?.[cls])
      return {
        label: inFolder
          ? t("access.alsoInRole", { name: role.name })
          : t("access.alsoInFolder", { name: words.place(folder) }),
        onPick: () => source.folder(role.id, folder, cls, !inFolder),
      };
    const up = folderLevel(world.rules, world.folders, role, folder, cls, false);
    const from = up.from === "folder" ? up.folders[0] : undefined;
    return from
      ? {
          label: t("access.sourceFolder", { name: words.place(from) }),
          onPick: () => source.folder(role.id, from, cls, inFolder),
        }
      : { label: t("access.sourceDefault"), onPick: () => source.byDefault(role.id, cls) };
  };
}

function Link({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="lk acc-src" onClick={onClick}>
      {children}
    </button>
  );
}
/** Ссылка на папку, где задано значение: «Имя». */
export function FolderLink({ role, folder, cls, inFolder }: CellAt & { cls: string; inFolder?: boolean }) {
  const words = useWords();
  const source = useSource();
  return <Link onClick={() => source.folder(role.id, folder, cls, inFolder)}>{`«${words.place(folder)}»`}</Link>;
}

interface SourceProps {
  role: AccessRole;
  cls: string;
  object: string;
  at: Level;
  /** Одним словом: места мало */
  short?: boolean;
}
/** Откуда уровень роли: исключение, папка или умолчание — со ссылкой туда. */
export function SourceText({ role, cls, object, at, short = false }: SourceProps) {
  const t = useT();
  const rich = useRich();
  const words = useWords();
  const source = useSource();
  if (at.from === "admin") return t("access.fromAdmin");
  if (at.from === "object") return <Link onClick={() => source.object(role.id, object)}>{t("access.fromObject")}</Link>;
  if (at.from === "default")
    return (
      <Link onClick={() => source.byDefault(role.id, cls)}>
        {t(short ? "access.fromDefaultShort" : "access.fromDefault")}
      </Link>
    );
  const links = (short ? at.folders.slice(0, 1) : at.folders).map((f, i) => (
    <Fragment key={f}>
      {i > 0 && ", "}
      <FolderLink role={role} folder={f} cls={cls} />
    </Fragment>
  ));
  if (short) return links;
  return (
    <>
      {rich(at.folders.length > 1 ? "access.fromFolders" : "access.fromFolder", { list: links })}
      {at.folders.length === 1 && at.folders[0] !== at.via && (
        <>
          {" "}
          <span className="sub">({t("access.liesIn", { name: words.place(at.via) })})</span>
        </>
      )}
    </>
  );
}

/** Объяснение ячейки матрицы: своё значение, значение выше или умолчание. */
export function Why({ role, folder, cls, inFolder }: CellAt & { cls: string; inFolder: boolean }) {
  const t = useT();
  const rich = useRich();
  const words = useWords();
  const source = useSource();
  const { world } = useAccess();
  const own = role.folderAccess[folder]?.[cls];
  const up = folderLevel(world.rules, world.folders, role, folder, cls, false);
  const above = up.from === "folder" ? up.folders[0] : undefined;
  const link = above ? (
    <FolderLink role={role} folder={above} cls={cls} inFolder={inFolder} />
  ) : (
    <Link onClick={() => source.byDefault(role.id, cls)}>{t("access.fromDefault")}</Link>
  );
  const name = words.place(folder);
  const upper = words.level(cls, up.level);
  const root = world.folders.get(folder)?.parent === null;
  const over = own && above && up.level !== own;
  const text = own
    ? rich(over ? "access.whyOwnOver" : "access.whyOwn", { name, level: words.level(cls, own) })
    : rich(above ? "access.whyUp" : root ? "access.whyRoot" : "access.whyDefault", { name, level: upper, link });
  return (
    <div className="acc-why">
      <b>{t("access.whereFrom")}</b>
      {role.global.unr ? (
        <p>{t("access.whyAdmin")}</p>
      ) : (
        <>
          <p>{text}</p>
          {over && <p>{rich("access.whyOver", { name, level: upper, link })}</p>}
          {own && <OwnMeta role={role} folder={folder} cls={cls} inFolder={inFolder} />}
          <p className="sub">{t("access.whyMany")}</p>
        </>
      )}
    </div>
  );
}

/** Кто и когда задал своё значение и где его ещё видно. */
function OwnMeta({ role, folder, cls, inFolder }: CellAt & { cls: string; inFolder: boolean }) {
  const t = useT();
  const rich = useRich();
  const words = useWords();
  const moment = useMoment();
  const { can } = useSystem();
  const { server } = useAccess();
  const { onPick } = useSourceLink(inFolder)({ role, folder }, cls);
  const was = roleOf(server, role.id)?.folderAccess[folder]?.[cls] ?? null;
  const now = role.folderAccess[folder]?.[cls] ?? null;
  const history = useQuery({
    queryKey: ["access", "cells"],
    enabled: can("listAccessCellHistory"),
    queryFn: () => listAccessCellHistory({ limit: 1000 }),
  });
  const last = history.data?.items.find((x) => x.roleId === role.id && x.key === folder && x.field === cls);
  const change = (from: string | null, to: string | null) => ({
    from: from ? words.level(cls, from) : t("access.notSetLower"),
    to: to ? words.level(cls, to) : t("access.notSetLower"),
  });
  const when =
    was !== now
      ? t("access.cellInDraft", change(was, now))
      : last && t("access.cellChanged", { actor: last.actor, at: moment(last.at), ...change(last.from, last.to) });
  const place = inFolder
    ? t("access.seenInRole", { name: role.name })
    : t("access.seenInFolder", { name: words.place(folder) });
  return (
    <p className="sub">
      {rich("access.alsoSeen", { link: <Link onClick={onPick}>{place}</Link> })}
      {when && (
        <>
          <br />
          {when}
        </>
      )}
    </p>
  );
}
