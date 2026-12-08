import { useMutation } from "@tanstack/react-query";
import { runKindAction } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { toast } from "../../ui/toasts";
import type { Device } from "./device";

/** «Определить»: модель спрашивают у самого устройства. */
export function useProbe(device: Device, onModel: (model: string) => void) {
  const t = useT();
  const { kinds } = useSystem();
  const problemText = useProblemText();
  const probe = useMutation({
    mutationFn: () => {
      const { ip, vendor, login, password } = device;
      const params = { ip, port: Number(device.port), vendor, ...(login && { login }), ...(password && { password }) };
      return runKindAction(device.kind, "probe", { params });
    },
    onSuccess: ({ result }) => {
      const model = result["model"];
      if (typeof model === "string" && model) {
        onModel(model);
        toast(t("add.probe.found"));
      } else toast(t(device.login && device.password ? "add.probe.none" : "add.probe.login"));
    },
    onError: (e) => toast(problemText(e)),
  });
  return {
    busy: probe.isPending,
    run: () => {
      if (!device.ip.trim() || !device.port || !device.vendor.trim()) toast(t("add.probe.need"));
      else if (!kinds.get(device.kind)?.actions?.some((a) => a.id === "probe")) toast(t("add.probe.cannot"));
      else probe.mutate();
    },
  };
}
