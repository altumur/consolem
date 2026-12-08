import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState, type ReactNode } from "react";
import { listUnits } from "../../../core/api/gen/contract";
import { useT } from "../../../core/i18n/I18n";
import { allPages } from "../../../core/units/queries";
import { Button } from "../../../ui/Button";

// С этого числа камер над списком есть поиск
const BIG = 9;
interface Props {
  /** Хранилище, в которое пишут камеры */
  source: string;
  /** null — все камеры */
  chosen: readonly string[] | null;
  radio: (group: string, checked: boolean, text: ReactNode, run: () => void) => ReactNode;
  onChange: (cameraIds: string[] | null) => void;
}
/** Камеры хранилища: все или отмеченные. */
export function CameraPicks({ source, chosen, radio, onChange }: Props) {
  const t = useT();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState(false);
  const query = useDeferredValue(q.trim().toLowerCase());
  const { data: cams } = useQuery({
    queryKey: ["units", "rules", "archiveCams", source],
    queryFn: () =>
      allPages((page) => listUnits({ archiveId: source, implements: "vms.camera/1", limit: 1000, ...page })),
  });
  if (!cams) return null;
  if (!cams.length) return <p className="sub">{t("rules.hc.noCams")}</p>;
  const isOn = (uid: string) => chosen?.includes(uid) ?? false;
  const shown = cams.filter((c) => (!only || isOn(c.uid)) && c.name.toLowerCase().includes(query));
  const big = cams.length >= BIG;
  const n = chosen?.length ?? 0;
  return (
    <>
      <div className="hc-seg" role="radiogroup" aria-label={t("rules.hc.cams")}>
        {radio("cm", !chosen, t("rules.hc.all", { n: cams.length }), () => onChange(null))}
        {radio("cm", !!chosen, t("rules.hc.pick"), () => onChange([]))}
      </div>
      {chosen && (
        <>
          {big && (
            <div className="hc-tools">
              <input
                type="text"
                className="hc-q"
                placeholder={t("rules.hc.find")}
                aria-label={t("rules.hc.find")}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <label className="chk">
                <input type="checkbox" checked={only} onChange={() => setOnly(!only)} /> {t("rules.hc.only")}
              </label>
              <Button small onClick={() => onChange([...new Set([...chosen, ...shown.map((c) => c.uid)])])}>
                {t("rules.hc.mark")}
              </Button>
              <Button small disabled={!n} onClick={() => onChange([])}>
                {t("rules.hc.unmark")}
              </Button>
            </div>
          )}
          <div className="hc-cams">
            {shown.map((c) => (
              <label className="chk" key={c.uid} title={c.name}>
                <input
                  type="checkbox"
                  checked={isOn(c.uid)}
                  onChange={() => onChange(isOn(c.uid) ? chosen.filter((x) => x !== c.uid) : [...chosen, c.uid])}
                />{" "}
                {c.name}
              </label>
            ))}
            {!shown.length && <p className="sub hc-none">{t("common.nothing")}</p>}
          </div>
          <p className="sub hc-count">
            {big && `${t("rules.hc.shown", { n: shown.length, all: cams.length })} · `}
            {t("rules.hc.marked", { n, all: cams.length })}
          </p>
          {!n && <p className="sub hc-warn">{t("rules.hc.none")}</p>}
        </>
      )}
    </>
  );
}
