import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { useAccess } from "./AccessProvider";
import { EffCells, EffHead, useTint } from "./EffectiveList";
import { countLevels, type EffNode, type EffRow } from "./effRows";
import { Ici } from "./Ici";
import { useObjectKind } from "./useObjectKind";
import { useNote, useWords } from "./useWords";

/** Имя и значок узла: папка, домен, вид вне папок. */
export function useNodeName() {
  const t = useT();
  const note = useNote();
  const words = useWords();
  const kind = useObjectKind();
  const { world } = useAccess();
  return ({ kind: of, id, all }: EffNode) => ({
    name:
      of === "loose"
        ? t("access.noFolder")
        : of === "class"
          ? (note("eff.group", id) ?? words.cls(id))
          : (world.folders.get(id)?.name ?? id),
    icon: of === "class" && all[0] ? kind(all[0].target).icon : null,
  });
}
export const keysOf = (nodes: readonly EffNode[]): string[] => nodes.flatMap((n) => [n.key, ...keysOf(n.kids)]);

interface TreeProps {
  many: boolean;
  /** Найденное: показать только его и всё раскрыть; null — не ищут */
  found: ReadonlySet<EffRow> | null;
  open: ReadonlySet<string>;
  onToggle: (key: string) => void;
}
/** Итог по папкам: свёрнутая папка говорит, сколько видно и какой доступ. */
export function EffectiveTree({ nodes, ...rest }: TreeProps & { nodes: readonly EffNode[] }) {
  const t = useT();
  return (
    <table className="acc-tbl eff-tbl eff-tree">
      <thead>
        <EffHead first={t("access.folderOrObject")} />
      </thead>
      <tbody>
        {nodes.map((n) => (
          <Branch key={n.key} node={n} depth={0} {...rest} />
        ))}
      </tbody>
    </table>
  );
}

// Больше строк в папке не рисуем: остальное — поиском
const MAX = 200;
function Branch({ node, depth, ...rest }: TreeProps & { node: EffNode; depth: number }) {
  const t = useT();
  const { many, found, open, onToggle } = rest;
  const { name, icon } = useNodeName()(node);
  if (found && !node.all.some((r) => found.has(r))) return null;
  const isOpen = !!found || open.has(node.key);
  const pad = { paddingInlineStart: depth * 18 + 34 };
  const own = found ? node.own.filter((r) => found.has(r)) : node.own;
  return (
    <>
      <tr
        className={found ? "eff-node" : "eff-node click"}
        onClick={() => {
          if (!found) onToggle(node.key);
        }}
      >
        <td style={{ paddingInlineStart: depth * 18 + 8 }}>
          <button
            type="button"
            className={isOpen ? "eff-chev open" : "eff-chev"}
            disabled={!!found}
            aria-expanded={isOpen}
            aria-label={name}
          >
            <Icon name="chevron-right" />
          </button>
          {icon && <Ici name={icon} />}{" "}
          <span className="eff-node-n" title={name}>
            {name}
          </span>
        </td>
        <td colSpan={3}>
          <div className="eff-node-r">
            <Bar rows={node.all} />
            <span className="eff-node-c">
              {t("access.nOf", { n: node.all.filter((r) => r.visible).length, total: node.all.length })}
            </span>
            <span className="eff-node-s">
              <Levels rows={node.all} />
            </span>
          </div>
        </td>
      </tr>
      {isOpen && (
        <>
          {node.kids.map((k) => (
            <Branch key={k.key} node={k} depth={depth + 1} {...rest} />
          ))}
          {own.slice(0, MAX).map((r) => (
            <tr key={r.target.id} className="eff-obj">
              <EffCells row={r} many={many} style={pad} />
            </tr>
          ))}
          {own.length > MAX && (
            <tr>
              <td colSpan={4} style={pad} className="sub">
                {t("access.refine", { n: own.length - MAX })}
              </td>
            </tr>
          )}
        </>
      )}
    </>
  );
}

function Bar({ rows }: { rows: readonly EffRow[] }) {
  const tint = useTint();
  const words = useWords();
  const { world } = useAccess();
  const counts = countLevels(world.rules, rows, words.level);
  const label = (c: (typeof counts)[number]) => `${words.level(c.cls, c.level)}: ${c.n}`;
  return (
    <div className="eff-bar" role="img" aria-label={counts.map(label).join(", ")}>
      {counts.map((c) => (
        <span
          key={c.cls + c.level}
          title={label(c)}
          style={{ width: `${(c.n / rows.length) * 100}%`, background: tint(c.cls, c.level) }}
        />
      ))}
    </div>
  );
}
function Levels({ rows }: { rows: readonly EffRow[] }) {
  const t = useT();
  const words = useWords();
  const { world } = useAccess();
  const counts = countLevels(world.rules, rows, words.level);
  const [first] = counts;
  if (first && counts.length === 1)
    return (
      <>
        <b>{words.level(first.cls, first.level)}</b> <span className="sub">{`— ${t("access.everything")}`}</span>
      </>
    );
  return (
    <>
      <span className="eff-mix">{`${t("access.mixed")}:`}</span>{" "}
      {counts.slice(0, 3).map((c, i) => (
        <span key={c.cls + c.level}>
          {`${i ? " · " : ""}${words.level(c.cls, c.level)} `}
          <b>{c.n}</b>
        </span>
      ))}
      {counts.length > 3 && (
        <>
          {" "}
          <span className="sub">{t("access.eff.more", { n: counts.length - 3 })}</span>
        </>
      )}
    </>
  );
}
