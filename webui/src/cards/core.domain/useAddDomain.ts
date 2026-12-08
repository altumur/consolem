import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createAction } from "../../core/api/action";
import { createUnits } from "../../core/api/gen/contract";
import type { UnitsCreateRequest, UnitsCreateResult } from "../../core/api/gen/contract.schemas";
import { useDomains } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { toast } from "../../ui/toasts";

/** Завести домен со свободным именем и открыть его. null — система не умеет. */
export function useAddDomain() {
  const t = useT();
  const client = useQueryClient();
  const { kinds, can } = useSystem();
  const problemText = useProblemText();
  const go = useNav((s) => s.go);
  const names = new Set(useDomains().data?.map((d) => d.name));
  const [busy, setBusy] = useState(false);
  const [create] = useState(() => createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body)));
  const kind = [...kinds.values()].find(
    (k) => k.implements?.includes("core.domain/1") && k.capabilities?.includes("create"),
  )?.kind;
  if (!kind || !can("createUnits")) return null;
  const run = async () => {
    setBusy(true);
    try {
      let n = names.size + 1;
      while (names.has(t("domain.newName", { n }))) n++;
      const { done, failed } = await create({ items: [{ kind, name: t("domain.newName", { n }), properties: {} }] });
      const unit = done[0]?.units[0];
      if (unit) go({ app: "hw", node: unit.uid, tab: "gen" }, { link: true });
      else toast(problemText(failed[0] ?? { code: "" }));
      for (const key of ["tree", "units"]) void client.invalidateQueries({ queryKey: [key] });
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}
