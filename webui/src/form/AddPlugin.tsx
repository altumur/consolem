import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { unitsQuery } from "../core/units/lists";
import { useOffer } from "./AddDialog";
import { AddForm } from "./AddForm";

interface Props {
  /** Сервер или домен */
  at: Unit;
  onClose: () => void;
  onCreated: (unit: Unit) => void;
}
/** «Добавить плагин»: сервер и модуль, который он даёт. */
export function AddPlugin({ at, onClose, onCreated }: Props) {
  const t = useT();
  const system = useSystem();
  const id = useId();
  const fromDomain = isOf(system, at.kind, "core.domain/1");
  const domainId = fromDomain ? at.uid : (at.domainId ?? "");
  const all = useQuery(unitsQuery({ implements: "vms.server/1", domainId })).data ?? [];
  const servers = all.filter((s) => s.properties["allocated"] !== false);
  const isOffline = (s: Unit) => s.status?.link === "offline";
  const [picked, setPicked] = useState<string | null>(fromDomain ? null : at.uid);
  const server = servers.find((s) => s.uid === picked) ?? servers.find((s) => !isOffline(s)) ?? servers[0];
  const offer = useOffer(server);
  if (!server) return null;
  return (
    <AddForm
      title={fromDomain ? t("plugin.add") : t("plugin.addTo", { name: server.name })}
      parent={server}
      offer={(offer.data ?? []).filter((x) => system.kinds.get(x.kind)?.origin?.plugin)}
      plugin={{
        busy: offer.isPending,
        lead: (
          <div>
            <label htmlFor={id}>{t("add.f.server")}</label>
            <select id={id} value={server.uid} onChange={(e) => setPicked(e.target.value)}>
              {servers.map((s) => (
                <option key={s.uid} value={s.uid}>
                  {isOffline(s) ? t("plugin.offline", { name: s.name }) : s.name}
                </option>
              ))}
            </select>
          </div>
        ),
        note: offer.isPending ? (
          <p className="sub" style={{ marginBlockStart: 10 }}>
            {t("common.loading")}
          </p>
        ) : (
          <div className="nt bk-warn">{t("plugin.none", { name: server.name })}</div>
        ),
      }}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}
