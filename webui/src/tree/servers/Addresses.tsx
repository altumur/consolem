import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { runKindAction } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { parseTargets, type Targets } from "../../form/add/addresses";
import { Button } from "../../ui/Button";
import { editServersDraft, useServersDraft } from "./openAddServers";
import { readProbed, type Probed } from "./serverRows";

const SCAN_MAX = 1024;
/** Опрос адресов: где ответит сервер. */
export function Addresses({ kind, onFound }: { kind: string; onFound: (found: Probed[]) => void }) {
  const t = useT();
  const problemText = useProblemText();
  const { text } = useServersDraft();
  const [parsed, setParsed] = useState<Targets | null>(null);
  const probe = useMutation({
    mutationFn: async (targets: Targets["targets"]) => {
      const { result } = await runKindAction(kind, "probe", { params: { targets } });
      return readProbed(result);
    },
    onSuccess: onFound,
  });
  const find = () => {
    const next = parseTargets(text, SCAN_MAX);
    setParsed(next);
    if (next.targets.length && !next.over) probe.mutate(next.targets);
  };
  const said = [
    parsed && !parsed.targets.length && !parsed.bad.length && t("addsrv.empty"),
    parsed?.over && t("addsrv.over", { n: SCAN_MAX }),
    parsed?.bad.length && t("addsrv.bad", { list: parsed.bad.join(", ") }),
    probe.error && problemText(probe.error),
  ].filter(Boolean);
  return (
    <div className="srv-addr">
      <label className="srv-lbl" htmlFor="srv-ips">
        {t("addsrv.addresses")}
      </label>
      <div className="srv-addr-row">
        <textarea
          id="srv-ips"
          className="ip-bulk-ta"
          rows={Math.min(4, text.split("\n").length)}
          spellCheck={false}
          placeholder="10.30.0.12, 10.30.0.20-40, 10.30.1.0/24"
          value={text}
          onChange={(e) => {
            editServersDraft({ text: e.target.value });
            setParsed(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey) return;
            e.preventDefault();
            find();
          }}
        />
        <Button busy={probe.isPending} onClick={find}>
          {t(probe.isPending ? "addsrv.finding" : "addsrv.find")}
        </Button>
      </div>
      {said.length ? (
        <p className="srv-bad" role="alert">
          {said.join(". ")}
        </p>
      ) : (
        <p className="srv-hint">{t("addsrv.about")}</p>
      )}
    </div>
  );
}
