import { useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { clusterKey, clusterNames, useServerLabel } from "./clusters";

const SHOWN = 8;

interface Props {
  /** Серверы домена */
  servers: readonly Unit[];
  mainId: string;
  value: readonly string[];
  onChange: (copies: string[]) => void;
}
/** Копии записи по порядку. */
export function Copies({ servers, mainId, value, onChange }: Props) {
  const t = useT();
  const labelOf = useServerLabel();
  const [q, setQ] = useState("");
  const serverOf = (id: string) => servers.find((s) => s.uid === id);
  const move = (i: number, by: number) => {
    const next = value.filter((_, k) => k !== i);
    next.splice(i + by, 0, ...value.slice(i, i + 1));
    onChange(next);
  };
  const busy = [mainId, ...value].flatMap((id) => serverOf(id) ?? []);
  const taken = new Set(busy.map(clusterKey));
  const low = q.trim().toLowerCase();
  const free = servers.filter((s) => !taken.has(clusterKey(s)) && s.name.toLowerCase().includes(low));
  const names = clusterNames(busy);
  return (
    <div className="rec-copies">
      <label>{t("rec.target.copies")}</label>
      {!value.length && <p className="sub">{t("rec.target.noCopies")}</p>}
      {value.map((id, i) => {
        const server = serverOf(id);
        return (
          <div key={id} className="rec-copy">
            <span className="rec-copy-n">{i + 1}</span>
            <span className="rec-copy-name">{server ? labelOf(server) : t("rec.target.gone")}</span>{" "}
            <Step label={t("rec.target.up")} disabled={i === 0} onClick={() => move(i, -1)}>
              ↑
            </Step>{" "}
            <Step label={t("rec.target.down")} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
              ↓
            </Step>{" "}
            <Step label={t("rec.target.drop")} onClick={() => onChange(value.filter((c) => c !== id))}>
              ×
            </Step>
          </div>
        );
      })}
      <p className="sub">{t("rec.target.note")}</p>
      <input
        type="search"
        autoComplete="off"
        aria-label={t("rec.target.find")}
        placeholder={t("rec.target.find")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div>
        {free.slice(0, SHOWN).map((s) => (
          <Button
            key={s.uid}
            small
            className="rec-pick"
            onClick={() => {
              setQ("");
              onChange([...value, s.uid]);
            }}
          >
            <Icon name="plus" />
            {labelOf(s)}
            {s.status?.link === "offline" && ` · ${t("rec.target.offline")}`}
          </Button>
        ))}
        {!free.length && <p className="sub">{t("rec.target.noServers")}</p>}
        {free.length > SHOWN && <p className="sub">{t("rec.target.more", { n: free.length - SHOWN })}</p>}
        {names && <p className="sub">{t("rec.target.taken", { names })}</p>}
      </div>
    </div>
  );
}

function Step(props: { label: string; disabled?: boolean; onClick: () => void; children: string }) {
  const { label, disabled = false, onClick, children } = props;
  return (
    <Button small aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </Button>
  );
}
