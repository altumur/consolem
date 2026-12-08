import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useNames } from "../../form/RefField";
import { Confirm } from "../../ui/Confirm";
import { toast } from "../../ui/toasts";
import { fingerprintOf, useServerMove } from "./useServerMove";

/** Принять серверы в домен. У коробок с отпечатком сначала спрашивает о нём: иначе примут чужую. */
export function useAccept(domainId: string, onStart?: () => void) {
  const t = useT();
  const move = useServerMove();
  const domain = useNames([domainId]).get(domainId) ?? "";
  const [asked, setAsked] = useState<readonly Unit[] | null>(null);
  const run = async (servers: readonly Unit[]) => {
    onStart?.();
    const { ok, reason } = await move(servers, domainId);
    const failed = servers.length - ok;
    if (servers.length === 1 && reason) toast(reason);
    else if (reason) toast(t("server.accept.partly", { n: ok, failed, reason }));
    else toast(ok === 1 ? t("server.accept.one", { domain }) : t("server.accept.many", { n: ok }));
  };
  return {
    accept: (servers: readonly Unit[]) => {
      if (servers.some(fingerprintOf)) setAsked(servers);
      else void run(servers);
    },
    dialog: asked && <Fingerprints servers={asked} onConfirm={() => void run(asked)} onClose={() => setAsked(null)} />,
  };
}

function Fingerprints({
  servers,
  onConfirm,
  onClose,
}: {
  servers: readonly Unit[];
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const known = servers.filter(fingerprintOf);
  const n = known.length;
  return (
    <Confirm
      title={t("server.print.title", { n })}
      action={t("server.print.ok", { n })}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <ul className="fp-list">
        {known.map((s) => (
          <li key={s.uid}>
            {[s.name, s.properties["ip"]].filter(Boolean).join(" · ")}
            <code>{fingerprintOf(s)}</code>
          </li>
        ))}
      </ul>
      <p className="sub">{t("server.print.hint")}</p>
    </Confirm>
  );
}
