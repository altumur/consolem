import { memo, useEffect, type CSSProperties, type MouseEvent } from "react";
import { usePending } from "../core/deletion/deletion";
import { useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { archiveIcon } from "../core/kinds/archiveIcon";
import { useSystem } from "../core/kinds/SystemProvider";
import { busyOf, useQueue } from "../core/ops/queue";
import { Chevron } from "../ui/Chevron";
import { Icon, type IconName } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";
import { Marked } from "../ui/Marked";
import { useTreeFilter } from "./filter";
import { RenameField } from "./RenameField";
import { useCut } from "./rowMenu";
import { nodeStatus, nodeTitle, type Fault } from "./nodeStatus";
import type { Mark } from "./marks";
import type { MoreRow, NodeRow, Row } from "./rows";

export type Part = "toggle" | "check" | "row";
interface Props {
  row: Row;
  id: string;
  current: boolean;
  mark: Mark;
  onPart: (row: NodeRow, part: Part, e: MouseEvent) => void;
  onMore: (row: MoreRow) => void;
  /** Ветка выше открытого объекта: читать её дальше — увозить его из окна */
  held: boolean;
  /** Имя — жирным */
  strong: boolean;
  /** Имя правят в строке */
  onRename?: ((name: string | null) => void) | undefined;
}

// Строка — тот же объект, пока её ветка не перечитана: прокрутка не перерисовывает стоящие строки
export const TreeRow = memo(function TreeRow({
  row,
  id,
  current,
  mark,
  onPart,
  onMore,
  held,
  strong,
  onRename,
}: Props) {
  const t = useT();
  if (row.type === "node")
    return <Node row={row} id={id} current={current} mark={mark} onPart={onPart} strong={strong} onRename={onRename} />;
  if (row.type === "more") return <More row={row} held={held} onMore={onMore} />;
  if (row.type === "caption")
    return (
      <div className="as-cap" style={indent(row.level)}>
        {row.text}
      </div>
    );
  if (row.type === "note")
    return (
      <div className="n n-more" style={indent(row.level)}>
        <span className="tw" />
        <span className="nm sub">{t("tree.domainOffline")}</span>
      </div>
    );
  return (
    <div className="n n-skel" style={indent(row.level)}>
      <span className="tw" />
      <span className="sk sk-ic" />
      <span className="sk" style={{ width: "40%" }} />
    </div>
  );
});

const DRAFT = { color: "var(--one-warning-icon)", fontSize: 9 };
const STRONG = { font: "var(--one-type-label-strong)" };
const indent = (level: number) => ({ "--l": level }) as CSSProperties;

function Node({
  row,
  id,
  current,
  mark,
  onPart,
  strong,
  onRename,
}: Omit<Props, "row" | "onMore" | "held"> & { row: NodeRow }) {
  const { node, level, expandable, open, hollow, count, label } = row;
  const system = useSystem();
  const isDetector = isOf(system, node.kind, "vms.detector/1");
  const t = useT();
  const q = useTreeFilter((s) => s.q);
  const draftName = useDrafts((s) => {
    const edit = s.drafts[node.id]?.edits.find((e) => e.path[0] === "name");
    return typeof edit?.value === "string" ? edit.value : undefined;
  });
  const edited = useDrafts((s) => node.id in s.drafts);
  const pending = usePending(node.id);
  const busy = useQueue((s) => busyOf(s.job).has(node.id));
  const cut = useCut().includes(node.id);
  const status = nodeStatus(node);
  const { off } = status;
  const place = node.group === true || status.lost !== null || !node.unit?.brief;
  const cls = [
    "n",
    place && "srv",
    (node.kind === "folder" || node.kind === "nofolder") && "fld",
    node.kind === "unlinked" && "as-norec-top",
    current && "on",
    mark === "on" && "mark",
    busy && "busy",
    hollow && "n-slice-empty",
    (off || pending || cut) && "off",
  ];
  return (
    <div
      id={id}
      className={cls.filter(Boolean).join(" ")}
      style={indent(level)}
      role="treeitem"
      title={label?.tip}
      aria-level={level + 1}
      aria-selected={current}
      {...(expandable && { "aria-expanded": open })}
      onClick={(e) => {
        onPart(row, "row", e);
      }}
    >
      <span
        className="tw"
        onClick={(e) => {
          if (!expandable) return;
          e.stopPropagation();
          onPart(row, "toggle", e);
        }}
      >
        {expandable && <Chevron open={open} />}
      </span>
      {node.kind !== "svcs" && <Check row={row} mark={mark} onPart={onPart} />}
      {node.kind !== "detkind" && <KindMark row={row} lost={status.lost} />}
      <span className="nm" style={strong ? STRONG : undefined}>
        {onRename ? (
          <RenameField name={draftName ?? node.name} onDone={onRename} />
        ) : (
          <Marked
            text={label?.name ?? nodeTitle(draftName === undefined ? node : { ...node, name: draftName })}
            q={q}
          />
        )}
        {label?.also !== undefined && (
          <span className="dl-nm-cam">
            {" · "}
            <Marked text={label.also} q={q} />
          </span>
        )}
      </span>
      {isDetector && count ? (
        <span className="dw-tsub" title={t("tree.subs", { n: count })}>
          <Icon name="list-tree" size={12} />
          {count}
        </span>
      ) : null}
      <span className="n-meta">
        <span className="n-cnt">{(!open || node.kind === "detkind") && !isDetector && count ? count : null}</span>
        {pending && <span className="sub">{t("delete.row", { n: Math.ceil(pending.leftMs / 1000) })}</span>}
        {busy && <span className="busy-chip">{t("tree.busy")}</span>}
        {edited && !pending && (
          // Знак, а не слово: в узком дереве слово отняло бы место у имени
          <span role="img" aria-label={t("card.draft")} title={t("card.draft")} style={DRAFT}>
            ●
          </span>
        )}
        {status.mark && status.mark !== "license" ? (
          <FaultMark fault={status.mark} />
        ) : (
          <span className="n-tail">{status.mark && <License />}</span>
        )}
      </span>
    </div>
  );
}

function Check({ row, mark, onPart }: Pick<Props, "mark" | "onPart"> & { row: NodeRow }) {
  const t = useT();
  return (
    <span
      className={mark === "off" ? "n-chk" : `n-chk ${mark}`}
      role="checkbox"
      aria-checked={mark === "part" ? "mixed" : mark === "on"}
      aria-label={t("tree.check", { name: row.node.name })}
      onClick={(e) => {
        e.stopPropagation();
        onPart(row, "check", e);
      }}
    />
  );
}

function KindMark({ row: { node, open, label }, lost }: { row: NodeRow; lost: "domain" | "server" | null }) {
  const t = useT();
  const system = useSystem();
  const { kinds } = system;
  const code =
    label?.icon ??
    archiveIcon(system, node.kind) ??
    GROUP_ICON[node.kind] ??
    node.icon ??
    kinds.get(node.kind)?.icon ??
    node.kind;
  const icon = kindIcon(code);
  const name = icon === "folder" && open ? "folder-open" : icon;
  const image = name ? <Icon name={name} /> : "•";
  if (!lost) return <span className={`ici ici-${cssName(code)}`}>{image}</span>;
  return (
    <span
      className={`ici ici-${cssName(code)} ici-stmark ici-nosig`}
      role="img"
      aria-label={t(lost === "domain" ? "tree.lost.domain" : "tree.lost.server")}
    >
      {image}
      <span className="ici-overlay" aria-hidden="true">
        <svg className="ici-overlay-svg" viewBox="0 0 10 10">
          <circle cx="5" cy="5" r="4.65" fill="var(--one-danger)" />
          <path
            d="M3.4 3.4 6.6 6.6M6.6 3.4 3.4 6.6"
            stroke="var(--one-accent-on)"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </span>
  );
}
// Класс значка группы — как у её содержимого
const GROUP_ICON: Readonly<Record<string, string>> = { asbare: "unalloc", unlinked: "camera", detall: "det" };
const cssName = (code: string) => code.replace(/[^\w-]/g, "_");

const FAULT_ICON: Record<Fault, IconName> = { auth: "lock", conn: "unplug", drv: "cpu" };
function FaultMark({ fault }: { fault: Fault }) {
  const t = useT();
  return (
    <span className={`n-tail n-err e-${fault}`} role="img" aria-label={t(`tree.fault.${fault}`)}>
      <Icon name={FAULT_ICON[fault]} size={12} />
    </span>
  );
}
function License() {
  const t = useT();
  return <i className="d warn" role="img" aria-label={t("tree.license")} />;
}

function More({ row, held, onMore }: Pick<Props, "held" | "onMore"> & { row: MoreRow }) {
  const t = useT();
  const { state } = row;
  // Строка показалась на экране — читаем дальше сами
  useEffect(() => {
    if (state === "ready" && !held) onMore(row);
  }, [state, held, row, onMore]);
  if (state === "ready" || state === "busy")
    return (
      <div className="n n-skel" style={indent(row.level)}>
        <span className="tw" />
        <span className="sk sk-ic" />
        <span className="sk" style={{ width: "40%" }} />
      </div>
    );
  return (
    <div
      className="n n-more n-more-go"
      style={indent(row.level)}
      role="button"
      tabIndex={0}
      onClick={() => onMore(row)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onMore(row);
      }}
    >
      <span className="tw" />
      <span className="nm sub">{t(state === "asks" ? "contents.readMore" : "tree.unread")}</span>
    </div>
  );
}
