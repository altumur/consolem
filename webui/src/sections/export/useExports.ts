import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { getExportFileLink, listExports } from "../../core/api/gen/contract";
import type { Export, ExportFile, ExportPart } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useNav } from "../../core/nav/nav";
import { EXPORTS } from "../../form/export/exports";
import { NO_SECRETS, type Order } from "../../form/export/order";
import { useNames } from "../../form/RefField";
import { saveFile, saveUrl } from "../../ui/saveFile";
import { toast } from "../../ui/toasts";

// Заказ не пропадает, когда уходят в другой раздел
const draft = createStore<{ order: Order | null }>(() => ({ order: null }));
export const useDraft = () => useStore(draft, (s) => s.order);
export const setDraft = (order: Order | null) => {
  draft.setState({ order });
};
/** Ушли из раздела: заказ ждёт, секреты — нет. */
export const dropSecrets = () => {
  draft.setState(({ order }) => ({ order: order && { ...order, ...NO_SECRETS } }));
};

export function useExports() {
  const { can } = useSystem();
  return useQuery({
    queryKey: EXPORTS,
    enabled: can("listExports"),
    queryFn: async () => (await listExports({ mine: true, limit: 50 })).items,
  });
}

/** Открытое задание; нет — новый заказ. */
export function useOpenExport() {
  const id = useNav((s) => s.place.job);
  return useExports().data?.find((x) => x.id === id);
}

const MOMENT = { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" } as const;

/** Как экран называет задание и его части. */
export function useJobWords(jobs: readonly Export[]) {
  const t = useT();
  const intl = useIntl();
  const names = useNames([...new Set(jobs.flatMap((x) => x.request.cameras.map((c) => c.uid)))]);
  const nameOf = (uid: string) => names.get(uid) ?? uid;
  const time = (at: string) => intl.formatDate(at, MOMENT);
  return {
    nameOf,
    time,
    title: ({ request }: Export) => {
      const [first, ...rest] = request.cameras;
      const what = request.mode === "video" ? "video" : request.source === "live" ? "live" : "frame";
      return t(`exp.job.${what}`, {
        x: [first ? nameOf(first.uid) : "—", rest.length > 0 && `+${String(rest.length)}`].filter(Boolean).join(" "),
        format: request.format.toUpperCase(),
      });
    },
    when: (part: ExportPart | undefined) => {
      if (part?.at) return time(part.at);
      if (!part?.from || !part.to) return "";
      return `${time(part.from)}–${intl.formatTime(part.to, { timeStyle: "medium" })}`;
    },
  };
}

/** Ссылку берут перед самым скачиванием: она живёт недолго. */
export function useFileDownload() {
  const t = useT();
  const problem = useProblemText();
  return async (job: Export, file: ExportFile, open = false) => {
    try {
      const { url } = await getExportFileLink(job.id, file.id);
      // Стенд видео не отдаёт — только памятку
      if (url.startsWith("stub:"))
        saveFile(`${file.name}.txt`, `${t("exp.stub")}\n${file.name}\n${url}\n`, "text/plain");
      else if (open) window.open(url, "_blank", "noopener");
      else saveUrl(url, file.name);
    } catch (e) {
      toast(problem(e));
    }
  };
}
