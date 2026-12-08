import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import { NO_FOLDER } from "./EffectiveFilter";
import type { EffFilter } from "./effectiveHits";
import { useTint } from "./EffectiveList";
import { useNodeName } from "./EffectiveTree";
import { countLevels, effectiveTree, type EffNode, type EffRow } from "./effRows";
import { Ici } from "./Ici";
import type { AccessRole } from "./model";
import { useObjectKind } from "./useObjectKind";
import { useWords } from "./useWords";

type Pick = (filter: EffFilter) => void;
interface Line {
  node: EffNode;
  depth: number;
}
const flat = (nodes: readonly EffNode[], depth = 0): Line[] =>
  nodes.flatMap((node) => [{ node, depth }, ...flat(node.kids, depth + 1)]);

interface Props {
  rows: readonly EffRow[];
  roles: readonly AccessRole[];
  onPick: Pick;
}
/** Вклад ролей: папка × роль и итог. Щелчок — объекты списком. */
export function EffectiveMatrix({ rows, roles, onPick }: Props) {
  const t = useT();
  const { world } = useAccess();
  return (
    <>
      <p className="sub eff-mx-hint">{t("access.byRolesHint")}</p>
      <div className="card">
        <div className="cb" style={{ overflow: "auto", padding: 0 }}>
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
                  <Name node={node} depth={depth} />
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
      </div>
    </>
  );
}

function Name({ node, depth }: Line) {
  const { name, icon } = useNodeName()(node);
  return (
    <td className="eff-mx-n" style={{ paddingInlineStart: depth * 14 + 8 }}>
      {icon && (
        <>
          <Ici name={icon} />{" "}
        </>
      )}
      {`${name} `}
      <small className="sub">{node.all.length}</small>
    </td>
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
  const kind = useObjectKind();
  const { world } = useAccess();
  const counts = countLevels(world.rules, node.all, words.level, levelOf);
  const [top] = counts;
  if (!top) return <td className="eff-mx-c sub">—</td>;
  const one = counts.length === 1;
  const level = words.level(top.cls, top.level);
  const first = node.all[0]?.target;
  const scope: EffFilter =
    node.kind === "class"
      ? { type: first ? kind(first).name : "" }
      : node.kind === "domain"
        ? { dom: node.id }
        : node.kind === "loose"
          ? { dom: node.id, folder: NO_FOLDER }
          : { folder: node.id };
  const sameClass = new Set(node.all.map((x) => x.cls)).size === 1;
  return (
    <td
      className={["eff-mx-c", !one && "mix", total && "tot"].filter(Boolean).join(" ")}
      style={one ? { background: tint(top.cls, top.level) } : undefined}
      title={one ? undefined : counts.map((c) => `${words.level(c.cls, c.level)}: ${c.n}`).join(", ")}
    >
      <button type="button" onClick={() => onPick(one && total ? { ...scope, lv: level } : scope)}>
        {one ? level : sameClass ? t("access.mixedTop", { level }) : t("access.mixedOne")}
      </button>
    </td>
  );
}
