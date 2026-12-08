import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { runKindAction } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { parseTargets, type Targets } from "../../form/add/addresses";
import { useNames } from "../../form/RefField";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { canCreateServer, closeAddServers, probeKind } from "./openAddServers";
import { isNew, readProbed, type Probed, type ServerRow } from "./serverRows";

interface Props {
  rows: readonly ServerRow[];
  marked: ReadonlySet<string>;
  busy: boolean;
  onMark: (marked: ReadonlySet<string>) => void;
  onRefresh: () => void;
  onProbed: (rows: readonly Probed[]) => void;
}
/** Шаг «Какие серверы». */
export function ServerPick({ rows, marked, busy, onMark, onRefresh, onProbed }: Props) {
  const t = useT();
  const system = useSystem();
  const [query, setQuery] = useState("");
  const creates = canCreateServer(system);
  const can = (r: ServerRow) => isNew(r) && (creates || r.serverId !== null);
  const shown = rows.filter((r) => matches(query, r.name, r.ip));
  const free = shown.filter(can);
  const all = free.length > 0 && free.every((r) => marked.has(r.key));
  const flip = (list: readonly ServerRow[], on: boolean) => {
    const keys = new Set(list.map((r) => r.key));
    onMark(new Set([...[...marked].filter((k) => !keys.has(k)), ...(on ? keys : [])]));
  };
  const part = (list: readonly ServerRow[]) =>
    list.map((r) => <Row key={r.key} row={r} can={can(r)} marked={marked.has(r.key)} onMark={(on) => flip([r], on)} />);
  const byAddress = shown.filter((r) => r.status !== "net");
  const inNet = shown.filter((r) => r.status === "net");
  const kind = probeKind(system);
  return (
    <>
      {kind && (
        <Addresses
          kind={kind}
          onFound={(found) => {
            onProbed(found);
            // Ради этих адресов и спрашивали
            const fresh = found.filter((p) => p.status === "found" && (creates || p.serverId));
            onMark(new Set([...marked, ...fresh.map((p) => p.serverId ?? `${p.ip}:${p.port}`)]));
          }}
        />
      )}
      <div className="srv-hd">
        <SearchBox value={query} placeholder={t("server.find")} onChange={setQuery} />
        <label className="unalloc-all">
          <input type="checkbox" checked={all} disabled={!free.length} onChange={() => flip(free, !all)} />
          <span>{t("add.markAll")}</span>
        </label>
      </div>
      <div className="srv-list">
        {byAddress.length > 0 && (
          <Part
            title={t("addsrv.byAddress")}
            note={t("addsrv.probed", {
              n: byAddress.length,
              found: byAddress.filter((r) => r.status === "found").length,
            })}
            action={
              <button type="button" className="ch-act" onClick={() => onProbed([])}>
                {t("addsrv.drop")}
              </button>
            }
          >
            {part(byAddress)}
          </Part>
        )}
        <Part
          title={t("add.tab.net")}
          note={inNet.length || ""}
          action={
            <button type="button" className="ch-act" disabled={busy} onClick={onRefresh}>
              <Icon name="refresh-cw" />
              {t("server.refresh")}
            </button>
          }
        >
          {part(inNet)}
          {!inNet.length && <p className="srv-empty">{t(kind ? "addsrv.noneAsk" : "addsrv.none")}</p>}
        </Part>
      </div>
    </>
  );
}

function Part({
  title,
  note,
  action,
  children,
}: {
  title: string;
  note: ReactNode;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className="srv-cap">
        <b>{title}</b>
        <span>{note}</span>
        {action}
      </div>
      {children}
    </>
  );
}

const SCAN_MAX = 1024;
function Addresses({ kind, onFound }: { kind: string; onFound: (found: Probed[]) => void }) {
  const t = useT();
  const problemText = useProblemText();
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<Targets | null>(null);
  const probe = useMutation({
    mutationFn: async (targets: Targets["targets"]) => {
      const { result } = await runKindAction(kind, "probe", { params: { targets } });
      return readProbed(result);
    },
    onSuccess: onFound,
  });
  const find = () => {
    const next = parseTargets(text, SCAN_MAX);
    setParsed(next);
    if (next.targets.length && !next.over) probe.mutate(next.targets);
  };
  const said = [
    parsed && !parsed.targets.length && !parsed.bad.length && t("addsrv.empty"),
    parsed?.over && t("addsrv.over", { n: SCAN_MAX }),
    parsed?.bad.length && t("addsrv.bad", { list: parsed.bad.join(", ") }),
    probe.error && problemText(probe.error),
  ].filter(Boolean);
  return (
    <div className="srv-addr">
      <label className="srv-lbl" htmlFor="srv-ips">
        {t("addsrv.addresses")}
      </label>
      <div className="srv-addr-row">
        <textarea
          id="srv-ips"
          className="ip-bulk-ta"
          rows={Math.min(4, text.split("\n").length)}
          spellCheck={false}
          placeholder="10.30.0.12, 10.30.0.20-40, 10.30.1.0/24"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setParsed(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey) return;
            e.preventDefault();
            find();
          }}
        />
        <Button busy={probe.isPending} onClick={find}>
          {t(probe.isPending ? "addsrv.finding" : "addsrv.find")}
        </Button>
      </div>
      {said.length ? (
        <p className="srv-bad" role="alert">
          {said.join(". ")}
        </p>
      ) : (
        <p className="srv-hint">{t("addsrv.about")}</p>
      )}
    </div>
  );
}

const TONE = { found: "ok", dead: "dead", "in-domain": "dup" } as const;
function Row({
  row,
  can,
  marked,
  onMark,
}: {
  row: ServerRow;
  can: boolean;
  marked: boolean;
  onMark: (on: boolean) => void;
}) {
  const t = useT();
  const go = useNav((s) => s.go);
  const domain = useNames(row.domainId ? [row.domainId] : []).get(row.domainId ?? "") ?? "";
  const { status, serverId } = row;
  const label =
    status === "found" && !can
      ? t("addsrv.noCreate")
      : status === "net"
        ? ""
        : t(`addsrv.status.${status}`, { domain });
  return (
    <label className={can ? "it" : "it srv-off"}>
      <span className="unalloc-chk">
        {can && (
          <input
            type="checkbox"
            aria-label={t("add.mark", { name: row.name || row.ip })}
            checked={marked}
            onChange={(e) => onMark(e.target.checked)}
          />
        )}
      </span>
      <span>
        <Icon name="server" />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        {row.name || row.ip}
        <small>{`${row.ip}:${row.port}`}</small>
      </span>
      {status !== "net" && <span className={`ip-st ${TONE[status]}`}>{label}</span>}
      {status === "in-domain" && serverId && (
        <Button
          small
          onClick={() => {
            closeAddServers();
            go({ app: "hw", node: serverId, tab: "gen" }, { link: true });
          }}
        >
          {t("add.go")}
        </Button>
      )}
    </label>
  );
}
