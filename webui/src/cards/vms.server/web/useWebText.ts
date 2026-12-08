import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import { CERT, hasHttps, webOf, type WebError } from "./web";

/** Сертификат, который ждёт «Применить». */
export const useCertStep = (uid: string) => useDrafts((s) => s.steps[uid]?.find((x) => x.op === CERT));

/** Состояние веб- и ONVIF-сервера словами. */
export function useWebText(unit: Unit) {
  const t = useT();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const https = hasHttps(unit, useCertStep(unit.uid));
  const web = webOf(unit, draft);
  const badge = web.enabled ? (https ? "HTTPS" : "HTTP") : t("web.off");
  const onvif = web.onvifEnabled === false ? t("web.off") : String(web.onvifPort ?? "—");
  return { web, https, draft, badge, tile: `${badge} · ONVIF ${onvif}` };
}

export function useWebError() {
  const t = useT();
  return (error: WebError | undefined) => {
    if (!error) return "";
    if (error.type === "taken") return t("web.error.taken", { name: t(`web.${error.by}`) });
    if (error.type === "reserved") return t("web.error.reserved", { from: error.from, to: error.to });
    return t(`web.error.${error.type}`);
  };
}
