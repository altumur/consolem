import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { listUnits, putUnitRecordingTarget } from "../../../core/api/gen/contract";
import type { RecordingTargetRequest, Unit } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { same } from "../../../core/draft/draft";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { unitKey } from "../../../core/units/queries";
import { useNames } from "../../../form/RefField";
import { Button } from "../../../ui/Button";
import { toast } from "../../../ui/toasts";

/** «Сервер записи»: система сама ставит камеры на серверы, а её просят, где писать и где хранить копии. */
export function RecordingTarget({ unit }: { unit: Unit }) {
  const t = useT();
  const { limits } = useSystem();
  const client = useQueryClient();
  const problemText = useProblemText();
  const observed = unit.status?.observed?.["recordingTarget"] as Partial<RecordingTargetRequest> | null | undefined;
  const saved = { serverId: observed?.serverId ?? null, copies: observed?.copies ?? [] };
  const [edited, setEdited] = useState<RecordingTargetRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const { serverId, copies } = edited ?? saved;
  const servers = useQuery({
    queryKey: ["servers", unit.domainId],
    staleTime: 60_000,
    queryFn: () =>
      listUnits({
        implements: "vms.server/1",
        limit: limits.pageMax,
        ...(unit.domainId && { domainId: unit.domainId }),
      }),
  });
  const list = servers.data?.items ?? [];
  const names = useNames(copies);
  const free = list.filter((s) => s.uid !== serverId && !copies.includes(s.uid));
  const setCopies = (next: string[]) => setEdited({ serverId, copies: next });
  const move = (i: number, by: number) => {
    const next = copies.filter((_, k) => k !== i);
    next.splice(i + by, 0, ...copies.slice(i, i + 1));
    setCopies(next);
  };
  const save = async (target: RecordingTargetRequest) => {
    setBusy(true);
    try {
      client.setQueryData(unitKey(unit.uid), await putUnitRecordingTarget(unit.uid, target, ifMatch(unit.version)));
      setEdited(null);
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <label>
        {t("rec.target.main")}
        <select
          value={serverId ?? ""}
          onChange={(e) =>
            setEdited(
              e.target.value
                ? { serverId: e.target.value, copies: copies.filter((c) => c !== e.target.value) }
                : { serverId: null, copies: [] },
            )
          }
        >
          <option value="">{t("rec.target.unset")}</option>
          {list
            .filter((s) => !copies.includes(s.uid))
            .map((s) => (
              <option key={s.uid} value={s.uid}>
                {s.name}
              </option>
            ))}
        </select>
      </label>
      {serverId === null ? (
        <p className="sub">{t("rec.target.none")}</p>
      ) : (
        <div className="rec-copies">
          <span className="sub">{t("rec.target.copies")}</span>
          {!copies.length && <p className="sub">{t("rec.target.noCopies")}</p>}
          {copies.map((id, i) => (
            <div key={id} className="rec-copy">
              <span className="rec-copy-n">{i + 1}</span>
              <span className="rec-copy-name">{names.get(id) ?? t("rec.target.gone")}</span>
              <Button small aria-label={t("rec.target.up")} disabled={i === 0} onClick={() => move(i, -1)}>
                ↑
              </Button>
              <Button
                small
                aria-label={t("rec.target.down")}
                disabled={i === copies.length - 1}
                onClick={() => move(i, 1)}
              >
                ↓
              </Button>
              <Button small aria-label={t("rec.target.drop")} onClick={() => setCopies(copies.filter((c) => c !== id))}>
                ×
              </Button>
            </div>
          ))}
          <p className="sub">{t("rec.target.note")}</p>
          {free.length > 0 && (
            <select
              className="ca-add"
              aria-label={t("rec.target.add")}
              value=""
              onChange={(e) => setCopies([...copies, e.target.value])}
            >
              <option value="">＋ {t("rec.target.add")}…</option>
              {free.map((s) => (
                <option key={s.uid} value={s.uid}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {edited && !same(edited, saved) && (
        <div className="ca-foot">
          <Button small onClick={() => setEdited(null)}>
            {t("common.undo")}
          </Button>{" "}
          <Button small primary busy={busy} onClick={() => void save(edited)}>
            {t("rec.save")}
          </Button>
        </div>
      )}
    </>
  );
}
