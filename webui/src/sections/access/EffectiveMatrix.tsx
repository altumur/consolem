import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import type { EffFilter } from "./effectiveHits";
import { useTint } from "./EffectiveList";
import { useNodeName } from "./EffectiveTree";
import { countLevels, effectiveTree, type EffNode, type EffRow } from "./effRows";
import type { AccessRole } from "./model";
import { Card } from "./Page";
import { useWords } from "./useWords";

type Pick = (patch: Partial<EffFilter>) => void;
interface Line {
  node: EffNode;
  depth: number;
}
const flat = (nodes: readonly EffNode[], depth = 0): Line[] =>
  nodes.flatMap((node) => [{ node, depth }, ...flat(node.kids, depth + 1)]);

/** Вклад ролей: папка × роль и итог. Щелчок — объекты списком. */
export function EffectiveMatrix({
  rows,
  roles,
  onPick,
}: {
  rows: readonly EffRow[];
  roles: readonly AccessRole[];
  onPick: Pick;
}) {
  const t = useT();
  const name = useNodeName();
  const { world } = useAccess();
  return (
    <Card title={t("access.byRoles")}>
      <p className="acc-hint">{t("access.byRolesHint")}</p>
      <div className="acc-wrap">
        <table className="acc-tbl eff-mx">
          <thead>
            <tr>
              <th>{t("access.folder")}</th>
              {roles.map((r) => (
                <th key={r.id}>{r.name}</th>
              ))}
              <th className="tot">{t("access.total")}</th>
            </tr>
          </thead>
          <tbody>
            {flat(effectiveTree(world.folders, rows)).map(({ node, depth }) => (
              <tr key={node.key}>
                <td className="eff-mx-n" style={{ paddingInlineStart: depth * 14 + 8 }}>
                  {name(node)} <small className="sub">{node.all.length}</small>
                </td>
                {roles.map((r) => (
                  <Cell
                    key={r.id}
                    node={node}
                    levelOf={(x) => x.main.parts.find((p) => p.role.id === r.id)?.level}
                    onPick={onPick}
                  />
                ))}
                <Cell node={node} total levelOf={(x) => x.main.level} onPick={onPick} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

interface CellProps {
  node: EffNode;
  total?: boolean;
  levelOf: (row: EffRow) => string | undefined;
  onPick: Pick;
}
function Cell({ node, total = false, levelOf, onPick }: CellProps) {
  const t = useT();
  const tint = useTint();
  const words = useWords();
  const { world } = useAccess();
  const counts = countLevels(world.rules, node.all, words.level, levelOf);
  const [top] = counts;
  if (!top) return <td className="eff-mx-c sub">—</td>;
  const one = counts.length === 1;
  const level = words.level(top.cls, top.level);
  const kind = node.all[0]?.target.kind ?? "";
  return (
    <td
      className={["eff-mx-c", total && "tot", !one && "mix"].filter(Boolean).join(" ")}
      style={one ? { background: tint(top.cls, top.level) } : undefined}
      title={counts.map((c) => `${words.level(c.cls, c.level)}: ${c.n}`).join(", ")}
    >
      <button type="button" onClick={() => onPick(node.kind === "class" ? { kind } : { folder: node.id })}>
        {one ? level : t("access.mixedTop", { level })}
      </button>
    </td>
  );
}
