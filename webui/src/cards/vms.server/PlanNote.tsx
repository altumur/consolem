import type { Unit } from "../../core/api/gen/contract.schemas";
import type { PlanRow } from "../../core/draft/draft";
import { useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { RESTART } from "./ports";
import { textOf } from "./textOf";
import { hasHttps, urls, webOf } from "./web/web";

/** Что перезапустится после «Применить» и где искать сервер потом. */
export function PlanNote({ unit, rows }: { unit: Unit; rows: readonly PlanRow[] }) {
  const t = useT();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const { name } = unit;
  const web = webOf(unit, draft);
  const ip = textOf(unit.properties["ip"]);
  const changed = rows.filter((r) => r.path[1] === "webServer").map((r) => r.path[2] ?? "");
  const rtsp = changed.some((f) => f.startsWith("rtsp"));
  const http = changed.some((f) => !f.startsWith("rtsp") && f !== "onvifPort");
  const was = urls(webOf(unit), ip, hasHttps(unit)).join(" · ");
  const will = urls(web, ip, hasHttps(unit)).join(" · ");
  const notes: string[] = [];
  if (rows.some((r) => r.path.length === 2 && RESTART.includes(r.path[1] ?? "")))
    notes.push(t("server.plan.restart", { name }));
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
  return notes.map((note) => (
    <div key={note} className="nt bk-warn">
      <Icon name="triangle-alert" /> {note}
    </div>
  ));
}
