import type { Unit } from "../../core/api/gen/contract.schemas";
import type { PlanRow } from "../../core/draft/draft";
import { useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { RESTART } from "./ports";
import { textOf } from "./textOf";
import { useCertStep } from "./web/useWebText";
import { hasHttps, urls, webOf } from "./web/web";

/** Что перезапустится после «Применить» и где искать сервер потом. */
export function PlanNote({ unit, rows }: { unit: Unit; rows: readonly PlanRow[] }) {
  const t = useT();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const cert = useCertStep(unit.uid);
  const { name } = unit;
  const web = webOf(unit, draft);
  const ip = textOf(unit.properties["ip"]);
  const changed = rows.filter((r) => r.path[1] === "webServer").map((r) => r.path[2] ?? "");
  const rtsp = changed.some((f) => f.startsWith("rtsp"));
  const http = !!cert || changed.some((f) => !f.startsWith("rtsp") && f !== "onvifPort");
  const was = urls(webOf(unit), ip, hasHttps(unit)).join(" · ");
  const will = urls(web, ip, hasHttps(unit, cert)).join(" · ");
  const notes: string[] = [];
  if (http || rtsp)
    notes.push(
      [
        t("server.plan.web", { name, what: http && rtsp ? "both" : http ? "web" : "rtsp" }),
        http && was !== will && (will ? t("server.plan.address", { address: will }) : t("server.plan.noWeb")),
      ]
        .filter(Boolean)
        .join(" "),
    );
  if (changed.includes("onvifPort"))
    notes.push(
      web.onvifEnabled === false
        ? t("server.plan.onvifOff", { name })
        : t("server.plan.onvif", { name, address: `${ip}:${String(web.onvifPort)}` }),
    );
  const warn = (text: string) => (
    <div key={text} className="nt bk-warn">
      <Icon name="triangle-alert" /> {text}
    </div>
  );
  return (
    <>
      {notes.map(warn)}
      {cert && (
        <p className="sub">{t(cert.item.params?.["certificatePath"] ? "server.plan.certPath" : "server.plan.cert")}</p>
      )}
      <LogNote unit={unit} />
      {rows.some((r) => r.path.length === 2 && RESTART.includes(r.path[1] ?? "")) &&
        warn(t("server.plan.restart", { name }))}
    </>
  );
}

/** Уровень журнала меняет команда: «Отменить» его не вернёт. */
function LogNote({ unit: { uid, properties } }: { unit: Unit }) {
  const t = useT();
  const step = useDrafts((s) => s.steps[uid]?.find((x) => x.item.action === "setLogLevel"));
  if (!step) return null;
  const level = textOf(step.item.params?.["level"]);
  const base = textOf(properties["logLevelBase"]) || textOf(properties["logLevel"]);
  return <div className="nt">{t(level === base ? "server.plan.logBase" : "server.plan.log", { level, base })}</div>;
}
