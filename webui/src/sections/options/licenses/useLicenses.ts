import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { createLicenseKey, deleteLicenseKey, listLicenseKeys, patchLicenseKey } from "../../../core/api/gen/contract";
import type { LicenseKey, LicenseKeyPatch } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useLive } from "../../../core/units/Live";
import { saveUrl } from "../../../ui/saveFile";
import { toast } from "../../../ui/toasts";
import { asPatch, undoSteps } from "./model";

const LICENSES = ["licenses"];
export const ownersKey = (domainIds: readonly string[]) => [...LICENSES, "owners", ...domainIds];

export function useLicenses() {
  const { can } = useSystem();
  const client = useQueryClient();
  const { listen } = useLive();
  useEffect(
    () =>
      listen((m) => {
        if (m.type.startsWith("license.")) void client.invalidateQueries({ queryKey: LICENSES });
      }),
    [listen, client],
  );
  return useQuery({
    queryKey: [...LICENSES, "keys"],
    enabled: can("listLicenseKeys"),
    queryFn: async () => (await listLicenseKeys()).items,
  });
}

/** Ссылку стенда браузер не скачает. */
export function useDownload() {
  const t = useT();
  return (url: string, name: string) => {
    if (url.startsWith("stub:")) toast(t("lic.stubFile", { x: name }));
    else saveUrl(url, name);
  };
}

const readKeys = async () => (await listLicenseKeys()).items;

/** Записать ключ или удалить его; у обоих есть «Отменить». */
export function useKeyChanges() {
  const t = useT();
  const { can } = useSystem();
  const problem = useProblemText();
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: LICENSES });
  const failed = (e: unknown) => {
    toast(problem(e));
  };
  const undo = useMutation({
    mutationFn: async (run: () => Promise<string>) => run(),
    onSuccess: (text) => {
      toast(text);
    },
    onError: failed,
    onSettled: refresh,
  });

  const write = useMutation({
    mutationFn: async ({ key, patch }: { key: LicenseKey; patch: LicenseKeyPatch; done: string }) => {
      const before = await readKeys();
      await patchLicenseKey(key.id, patch, ifMatch(key.version));
      return { before, after: await readKeys() };
    },
    onSuccess: ({ before, after }, { done }) => {
      const steps = undoSteps(before, after);
      toast(done, {
        label: t("common.undo"),
        run: () => {
          undo.mutate(async () => {
            const now = await readKeys();
            const version = (keys: LicenseKey[], id: string) => keys.find((k) => k.id === id)?.version;
            if (steps.some((k) => version(now, k.id) !== version(after, k.id))) return t("lic.undoLate");
            for (const step of steps) {
              // Запись прежнего ключа могла сменить версию этого
              const fresh = (await readKeys()).find((k) => k.id === step.id);
              if (fresh) await patchLicenseKey(step.id, asPatch(step), ifMatch(fresh.version));
            }
            return t("opt.undone");
          });
        },
      });
    },
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: (key: LicenseKey) => deleteLicenseKey(key.id, ifMatch(key.version)),
    onSuccess: (_, key) => {
      const text = t("lic.deleted", { x: key.serial });
      if (!can("createLicenseKey") || (key.domainIds.length && !can("patchLicenseKey"))) {
        toast(text);
        return;
      }
      toast(text, {
        label: t("common.undo"),
        run: () => {
          undo.mutate(async () => {
            const { id, version } = await createLicenseKey(
              key.fileId ? { fileId: key.fileId } : { serial: key.serial },
            );
            if (key.domainIds.length) await patchLicenseKey(id, asPatch(key), ifMatch(version));
            return t("opt.undone");
          });
        },
      });
    },
    onError: failed,
    onSettled: refresh,
  });
  return { write, remove, failed, refresh };
}
