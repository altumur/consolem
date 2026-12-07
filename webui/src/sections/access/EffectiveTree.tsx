import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Chevron } from "../../ui/Chevron";
import { useAccess } from "./AccessProvider";
import { EffCells, useTint } from "./EffectiveList";
import { countLevels, effectiveTree, type EffNode, type EffRow } from "./effRows";
import { Card } from "./Page";
import { useWords } from "./useWords";

export function useNodeName() {
  const t = useT();
  const words = useWords();
  const { world } = useAccess();
  return ({ kind, id }: EffNode) =>
    kind === "loose" ? t("access.noFolder") : kind === "class" ? words.cls(id) : (world.folders.get(id)?.name ?? id);
}
const keysOf = (nodes: readonly EffNode[]): string[] => nodes.flatMap((n) => [n.key, ...keysOf(n.kids)]);

/** Итог по папкам: свёрнутая папка говорит, сколько видно и какой доступ. */
export function EffectiveTree({ rows, many }: { rows: readonly EffRow[]; many: boolean }) {
  const t = useT();
  const { world } = useAccess();
  const nodes = effectiveTree(world.folders, rows);
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(nodes.filter((n) => n.kind === "domain").map((n) => n.key)),
  );
  return (
    <Card
      title={t("access.foldersObjects")}
      head={
        <span className="eff-treeact">
          <button type="button" className="lk lk-act" onClick={() => setOpen(new Set(keysOf(nodes)))}>
            {t("access.openAll")}
          </button>{" "}
          ·{" "}
          <button type="button" className="lk lk-act" onClick={() => setOpen(new Set())}>
            {t("access.shutAll")}
          </button>
        </span>
      }
    >
      <table className="acc-tbl eff-tbl eff-tree">
        <thead>
          <tr>
            <th>{t("access.folderOrObject")}</th>
            <th>{t("access.level")}</th>
            <th>{t("access.from")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {nodes.map((n) => (
            <Branch
              key={n.key}
              node={n}
              depth={0}
              many={many}
              open={open}
              onToggle={(key) => {
                const next = new Set(open);
                if (!next.delete(key)) next.add(key);
                setOpen(next);
              }}
            />
          ))}
        </tbody>
      </table>
    </Card>
  );
}

// Больше строк в папке не рисуем: остальное — поиском
const MAX = 200;
interface BranchProps {
  node: EffNode;
  depth: number;
  many: boolean;
  open: ReadonlySet<string>;
  onToggle: (key: string) => void;
}
function Branch({ node, depth, many, open, onToggle }: BranchProps) {
  const t = useT();
  const name = useNodeName()(node);
  const isOpen = open.has(node.key);
  const pad = { paddingInlineStart: depth * 18 + 34 };
  return (
    <>
      <tr className="eff-node click" onClick={() => onToggle(node.key)}>
        <td style={{ paddingInlineStart: depth * 18 + 8 }}>
          <button
            type="button"
            className={isOpen ? "eff-chev open" : "eff-chev"}
            aria-expanded={isOpen}
            aria-label={name}
          >
            <Chevron open={isOpen} />
          </button>{" "}
          <span className="eff-node-n">{name}</span>
        </td>
        <td colSpan={3}>
          <div className="eff-node-r">
            <Bar rows={node.all} />
            <span className="sub">
              {t("access.nOf", { n: node.all.filter((r) => r.visible).length, total: node.all.length })}
            </span>
            <span>
              <Levels rows={node.all} />
            </span>
          </div>
        </td>
      </tr>
      {isOpen && (
        <>
          {node.kids.map((k) => (
            <Branch key={k.key} node={k} depth={depth + 1} many={many} open={open} onToggle={onToggle} />
          ))}
          {node.own.slice(0, MAX).map((r) => (
            <tr key={r.target.id} className="eff-obj">
              <EffCells row={r} many={many} style={pad} />
            </tr>
          ))}
          {node.own.length > MAX && (
            <tr>
              <td colSpan={4} style={pad} className="sub">
                {t("access.refine", { n: node.own.length - MAX })}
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
  const label = counts.map((c) => `${words.level(c.cls, c.level)}: ${c.n}`).join(", ");
  return (
    <div className="eff-bar" role="img" aria-label={label} title={label}>
      {counts.map((c) => (
        <span
          key={c.cls + c.level}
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
        <b>{words.level(first.cls, first.level)}</b> <span className="sub">— {t("access.everything")}</span>
      </>
    );
  return (
    <>
      <span className="eff-mix">{t("access.mixed")}</span>{" "}
      {counts
        .slice(0, 3)
        .map((c) => `${words.level(c.cls, c.level)} ${c.n}`)
        .join(" · ")}
      {counts.length > 3 && <span className="sub"> {t("access.more", { n: counts.length - 3 })}</span>}
    </>
  );
}
