import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useDomainChoice } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { MenuAt, type MenuEntry } from "../../ui/Menu";
import { PopoverAt } from "../../ui/Popover";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { setFolderLevel, together } from "./edits";
import { reveal, useFlashKey } from "./flash";
import { folderLevel, levelsOf } from "./levels";
import { MatrixNote, type Edited } from "./MatrixNote";
import { roleOf, type AccessRole } from "./model";
import { classParts } from "./parts";
import { useLabel, useNote, useWords } from "./useWords";
import { useSourceLink, Why } from "./Why";

export interface MatrixRow {
  key: string;
  role: AccessRole;
  folder: string;
  label: string;
  depth: number;
  locked: boolean;
}
/** Строки матрицы роли: папки выбранного домена. */
export function useFolderRows(role: AccessRole, locked: boolean): MatrixRow[] {
  const domain = useDomainChoice();
  const words = useWords();
  const { world } = useAccess();
  return useMemo(
    () =>
      [...world.folders.values()]
        .filter((f) => !domain || f.domain === domain)
        .map((f) => ({ key: f.id, role, folder: f.id, label: words.place(f.id), depth: f.depth, locked })),
    [world.folders, domain, role, locked, words],
  );
}

interface At {
  el: Element;
  row: number;
  col: number;
}
/** Права на папки: папка или роль × класс доступа. Стрелки, Home, End, Пробел и Enter — с клавиатуры. */
export function Matrix({ rows, first, inFolder = false }: { rows: MatrixRow[]; first: string; inFolder?: boolean }) {
  const t = useT();
  const label = useLabel();
  const note = useNote();
  const words = useWords();
  const { can } = useSystem();
  const { world, change } = useAccess();
  const source = useSourceLink(inFolder);
  const parts = classParts(world.rules.folderClasses);
  const columns = parts.flatMap(([, list]) => list);
  const [focus, setFocus] = useState({ row: 0, col: 0 });
  const [menu, setMenu] = useState<At | null>(null);
  const [why, setWhy] = useState<At | null>(null);
  const [edited, setEdited] = useState<Edited | null>(null);
  const cells = useRef(new Map<string, HTMLElement>());

  const at = (p: At | null) => {
    const row = p && rows[p.row];
    const cls = p && columns[p.col];
    return row && cls ? { row, cls } : null;
  };
  const own = (row: MatrixRow, cls: string) => row.role.folderAccess[row.folder]?.[cls] ?? "";
  const put = (row: MatrixRow, cls: string, level: string) => {
    if (change(setFolderLevel(row.role.id, row.folder, cls, level)))
      setEdited({ roleId: row.role.id, folder: row.folder, cls });
  };
  const readOnly = (row: MatrixRow) => row.locked || !can("applyAccess");
  const onKey = (e: KeyboardEvent<HTMLElement>, row: number, col: number) => {
    const move = (r: number, c: number) => {
      const to = { row: Math.min(Math.max(r, 0), rows.length - 1), col: Math.min(Math.max(c, 0), columns.length - 1) };
      setFocus(to);
      cells.current.get(`${to.row}:${to.col}`)?.focus();
    };
    const here = at({ el: e.currentTarget, row, col });
    const keys: Record<string, () => void> = {
      ArrowUp: () => move(row - 1, col),
      ArrowDown: () => move(row + 1, col),
      ArrowLeft: () => move(row, col - 1),
      ArrowRight: () => move(row, col + 1),
      Home: () => move(row, 0),
      End: () => move(row, columns.length - 1),
      Enter: () => setWhy({ el: e.currentTarget, row, col }),
      " ": () => {
        if (!here) return;
        if (readOnly(here.row)) {
          toast(t("access.readOnly"));
          return;
        }
        const values = ["", ...levelsOf(world.rules, here.cls)];
        put(here.row, here.cls, values[(values.indexOf(own(here.row, here.cls)) + 1) % values.length] ?? "");
      },
    };
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    run();
  };
  const picked = at(menu);
  const asked = at(why);
  const items: MenuEntry[] = picked
    ? [
        ...["", ...levelsOf(world.rules, picked.cls)].map((level) => ({
          id: level || "-",
          label: <span title={note(`levelHint.${picked.cls}`, level)}>{words.level(picked.cls, level || null)}</span>,
          checked: own(picked.row, picked.cls) === level,
          onPick: () => put(picked.row, picked.cls, level),
        })),
        { id: "gap", gap: true as const },
        { id: "source", ...source(picked.row, picked.cls) },
      ]
    : [];
  return (
    <>
      <Legend />
      <p className="acc-hint">{t("access.matrixHint")}</p>
      {edited && rows.some((r) => r.folder === edited.folder && r.role.id === edited.roleId) && (
        <MatrixNote
          edited={edited}
          onClose={() => setEdited(null)}
          onClear={(folders) => {
            change(together(...folders.map((f) => setFolderLevel(edited.roleId, f, edited.cls, ""))));
            setEdited(null);
          }}
        />
      )}
      <div className="acc-wrap">
        <table className="acc-mx" role="grid">
          <thead>
            <tr className="acc-mx-g">
              <th rowSpan={2} className="rh">
                {first}
              </th>
              {parts.map(([part, list]) => (
                <th key={part} colSpan={list.length}>
                  {label("part", part)}
                </th>
              ))}
            </tr>
            <tr>
              {columns.map((cls) => (
                <th key={cls}>{words.cls(cls)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={row.key}>
                <th scope="row" className="rh" style={{ paddingInlineStart: 8 + row.depth * 16 }}>
                  {row.label}
                </th>
                {columns.map((cls, c) => (
                  <Cell
                    key={cls}
                    row={row}
                    cls={cls}
                    locked={readOnly(row)}
                    focused={focus.row === r && focus.col === c}
                    cellRef={(el) => {
                      if (el) cells.current.set(`${r}:${c}`, el);
                      else cells.current.delete(`${r}:${c}`);
                    }}
                    onFocus={() => setFocus({ row: r, col: c })}
                    onKeyDown={(e) => onKey(e, r, c)}
                    onOpen={(el) => (readOnly(row) ? setWhy : setMenu)({ el, row: r, col: c })}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {menu && picked && <MenuAt anchor={menu.el} items={items} onClose={() => setMenu(null)} />}
      {why && asked && (
        <PopoverAt anchor={why.el} className="acc-menu" onClose={() => setWhy(null)}>
          <Why role={asked.row.role} folder={asked.row.folder} cls={asked.cls} inFolder={inFolder} />
        </PopoverAt>
      )}
    </>
  );
}

interface CellProps {
  row: MatrixRow;
  cls: string;
  locked: boolean;
  focused: boolean;
  cellRef: (el: HTMLElement | null) => void;
  onFocus: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  onOpen: (el: Element) => void;
}
function Cell({ row, cls, locked, focused, cellRef, onFocus, onKeyDown, onOpen }: CellProps) {
  const t = useT();
  const words = useWords();
  const flash = useFlashKey() === `cell|${row.role.id}|${row.folder}|${cls}`;
  const { server, world } = useAccess();
  const { rules, folders } = world;
  const { role, folder } = row;
  const own = role.folderAccess[folder]?.[cls] ?? "";
  const was = roleOf(server, role.id)?.folderAccess[folder]?.[cls] ?? "";
  const up = folderLevel(rules, folders, role, folder, cls, false);
  const above = up.from === "folder" ? words.place(up.folders[0] ?? "") : "";
  const name = words.place(folder);
  const [kind, text, title] = role.global.unr
    ? ["unset", "—", t("access.adminCell")]
    : own
      ? up.from === "folder" && up.level !== own
        ? ["ovr", words.level(cls, own), t("access.cellOver", { name, level: words.level(cls, up.level), above })]
        : ["", words.level(cls, own), t("access.cellOwn", { name })]
      : up.from === "folder"
        ? ["inh", `↑ ${words.level(cls, up.level)}`, t("access.cellInherited", { name, above })]
        : ["def", words.level(cls, up.level), t("access.cellDefault")];
  return (
    <td
      ref={(el) => {
        cellRef(el);
        if (flash) reveal(el);
      }}
      className={["c", kind, own !== was && "chg", locked && "ro", flash && "acc-flash"].filter(Boolean).join(" ")}
      role="gridcell"
      tabIndex={focused ? 0 : -1}
      title={title}
      aria-label={`${row.label}, ${words.cls(cls)}: ${text}`}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      onClick={(e) => onOpen(e.currentTarget)}
    >
      {text}
    </td>
  );
}

function Legend() {
  const t = useT();
  const full = t("access.full");
  const item = (cls: string, sample: string, text: string) => (
    <span className="acc-lg-i">
      <span className={`acc-lg ${cls}`}>{sample}</span>
      {text}
    </span>
  );
  return (
    <div className="acc-legend">
      {item("", full, t("access.legendOwn"))}
      {item("inh", `↑ ${full}`, t("access.legendInherited"))}
      {item("def", full, t("access.legendDefault"))}
      {item("ovr", full, t("access.legendOver"))}
    </div>
  );
}
