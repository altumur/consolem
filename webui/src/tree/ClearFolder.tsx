import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { createAction } from "../core/api/action";
import { createOperation } from "../core/api/gen/contract";
import type { Operation, OperationRequest } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { track } from "../core/ops/queue";
import { unitsQuery } from "../core/units/lists";
import { Confirm } from "../ui/Confirm";
import { toast } from "../ui/toasts";

const start = createAction<OperationRequest, Operation>((body) => createOperation(body));

/** «Убрать все объекты»: папка хранит ссылки, сами объекты остаются. */
export function ClearFolder({ uid, onClose }: { uid: string; onClose: () => void }) {
  const t = useT();
  const client = useQueryClient();
  const problemText = useProblemText();
  const { data } = useQuery(unitsQuery({ folderId: uid }));
  const own = data?.filter((u) => u.folders?.includes(uid));
  const empty = own?.length === 0;
  const tellEmpty = useEffectEvent(() => {
    toast(t("folder.clear.none"));
    onClose();
  });
  useEffect(() => {
    if (empty) tellEmpty();
  }, [empty]);
  if (!own?.length) return null;
  const clear = async () => {
    try {
      const started = await start({
        items: own.map((u) => ({ uid: u.uid, folders: (u.folders ?? []).filter((f) => f !== uid) })),
        expectedVersions: Object.fromEntries(own.map((u) => [u.uid, u.version])),
        wait: own.length <= 50,
      });
      const op = await track(t("folder.title"), started, new Map(own.map((u) => [u.uid, u.name])));
      const bad = op.items.find((i) => i.state === "fail");
      toast(
        bad ? problemText({ code: bad.code ?? "", ...(bad.params && { params: bad.params }) }) : t("folder.clear.ok"),
      );
    } catch (e) {
      toast(problemText(e));
    }
    for (const key of ["tree", "unit", "units"]) void client.invalidateQueries({ queryKey: [key] });
  };
  return (
    <Confirm
      title={t("folder.clear.title")}
      action={t("folder.clear.do")}
      count={own.length}
      warn={t("folder.clear.stay")}
      onClose={onClose}
      onConfirm={() => void clear()}
    >
      {t("folder.clear.what", { n: own.length })}
    </Confirm>
  );
}
