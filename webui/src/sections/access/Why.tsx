import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { listAccessCellHistory } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useAccess } from "./AccessProvider";
import { flashAt } from "./flash";
import { folderLevel, type Level } from "./levels";
import { roleOf, type AccessRole } from "./model";
import { useGo } from "./useGo";
import { useWords } from "./useWords";

/** Переход к месту, где задано значение. */
export function useSource() {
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

interface SourceProps {
  role: AccessRole;
  cls: string;
  object: string;
  at: Level;
  /** Без слова «папка»: места мало */
  short?: boolean;
}
/** Откуда уровень роли: исключение, папка или умолчание — со ссылкой туда. */
export function SourceText({ role, cls, object, at, short = false }: SourceProps) {
  const t = useT();
  const words = useWords();
  const source = useSource();
  if (at.from === "admin") return t("access.fromAdmin");
  if (at.from === "object") return <Link onClick={() => source.object(role.id, object)}>{t("access.fromObject")}</Link>;
  if (at.from === "default")
    return <Link onClick={() => source.byDefault(role.id, cls)}>{t("access.fromDefault")}</Link>;
  return (
    <>
      {!short && t(at.folders.length > 1 ? "access.fromFolders" : "access.fromFolder")}{" "}
      {at.folders.map((f, i) => (
        <span key={f}>
          {i > 0 && ", "}
          <Link onClick={() => source.folder(role.id, f, cls)}>«{words.place(f)}»</Link>
        </span>
      ))}
    </>
  );
}

/** Объяснение ячейки матрицы: своё значение, значение выше или умолчание. */
export function Why({ role, folder, cls, inFolder }: CellAt & { cls: string; inFolder: boolean }) {
  const t = useT();
  const words = useWords();
  const source = useSource();
  const { world } = useAccess();
  const own = role.folderAccess[folder]?.[cls];
  const up = folderLevel(world.rules, world.folders, role, folder, cls, false);
  const above = up.from === "folder" ? up.folders[0] : undefined;
  const link = above ? (
    <Link onClick={() => source.folder(role.id, above, cls, inFolder)}>«{words.place(above)}»</Link>
  ) : (
    <Link onClick={() => source.byDefault(role.id, cls)}>{t("access.fromDefault")}</Link>
  );
  const name = words.place(folder);
  const level = words.level(cls, own ?? up.level);
  return (
    <div className="acc-why">
      <b>{t("access.whereFrom")}</b>
      {role.global.unr ? (
        <p>{t("access.whyAdmin")}</p>
      ) : (
        <>
          <p>
            {own ? t("access.whyOwn", { name, level }) : t("access.whyUp", { name, level })} {!own && link}
          </p>
          {own && above && up.level !== own && (
            <p>
              {t("access.whyOver", { name, level: words.level(cls, up.level) })} {link}
            </p>
          )}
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
  const words = useWords();
  const { formatDate } = useIntl();
  const { can } = useSystem();
  const { server } = useAccess();
  const link = useSourceLink(inFolder)({ role, folder }, cls);
  const was = roleOf(server, role.id)?.folderAccess[folder]?.[cls] ?? null;
  const now = role.folderAccess[folder]?.[cls] ?? null;
  const history = useQuery({
    queryKey: ["access", "cells"],
    enabled: can("listAccessCellHistory"),
    queryFn: () => listAccessCellHistory({ limit: 1000 }),
  });
  const last = history.data?.items.find((x) => x.roleId === role.id && x.key === folder && x.field === cls);
  const change = (from: string | null, to: string | null) => ({
    from: words.level(cls, from),
    to: words.level(cls, to),
  });
  return (
    <p className="sub">
      <Link onClick={link.onPick}>{link.label}</Link>
      <br />
      {was !== now
        ? t("access.cellInDraft", change(was, now))
        : last &&
          t("access.cellChanged", {
            actor: last.actor,
            at: formatDate(last.at, { dateStyle: "short", timeStyle: "short" }),
            ...change(last.from, last.to),
          })}
    </p>
  );
}
