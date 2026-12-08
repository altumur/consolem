import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getExportGrant, retryExport } from "../../core/api/gen/contract";
import type { Export, RetryExportBody } from "../../core/api/gen/contract.schemas";
import { ApiError } from "../../core/api/problem";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { upsertExport } from "../../form/export/exports";
import { Labelled } from "../../form/export/fields";
import { useErrorText } from "../../form/export/useErrorText";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { toast } from "../../ui/toasts";

interface Needs {
  password: boolean;
  supervisor: boolean;
}

/** Повторить неудачные части. Пароль и супервизора сервер не хранит, поэтому их спрашивают снова. */
export function RetryButton({ job }: { job: Export }) {
  const t = useT();
  const { can } = useSystem();
  const client = useQueryClient();
  const go = useNav((s) => s.go);
  const problemText = useProblemText();
  const errorText = useErrorText();
  const [ask, setAsk] = useState<Needs | null>(null);
  const [password, setPassword] = useState("");
  const [supervisor, setSupervisor] = useState({ login: "", password: "" });
  const retry = useMutation({
    mutationFn: async (body: RetryExportBody | null) => {
      if (!body) {
        const ids = job.parts.filter((p) => p.state === "fail" || p.state === "cancel").map((p) => p.uid);
        const grant = can("getExportGrant") ? await getExportGrant({ ids: [...new Set(ids)].join(",") }) : null;
        const needs = {
          password:
            !(grant?.privacyForced && grant.refusal !== undefined) &&
            (grant?.passwordRequired === true || job.enforced?.password === true),
          supervisor: grant?.supervisorRequired === true || job.supervisedBy !== undefined,
        };
        if (needs.password || needs.supervisor) {
          setAsk(needs);
          return null;
        }
      }
      return retryExport(job.id, body ?? {});
    },
    onSuccess: (next) => {
      if (!next) return;
      upsertExport(client, next);
      go({ app: "exp", job: next.id });
    },
    onError: (e) => {
      const problem = e instanceof ApiError ? e.problem : null;
      toast(problem ? errorText(problem) : problemText(e));
      const field = problem?.field;
      if (field === "/supervisor" || field === "/password")
        setAsk((was) => ({
          password: field === "/password" || !!was?.password,
          supervisor: field === "/supervisor" || !!was?.supervisor,
        }));
    },
  });
  return (
    <>
      <Button
        small
        busy={retry.isPending}
        onClick={() => {
          retry.mutate(null);
        }}
      >
        {t("exp.retry")}
      </Button>
      {ask && (
        <Confirm
          title={t("exp.retry")}
          action={t("common.retry")}
          onConfirm={() => {
            const { login, password: secret } = supervisor;
            retry.mutate({ ...(password && { password }), ...(login && secret && { supervisor }) });
          }}
          onClose={() => {
            setAsk(null);
          }}
        >
          {ask.password && (
            <Labelled label={t("exp.password")}>
              {(id) => (
                <input
                  id={id}
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                />
              )}
            </Labelled>
          )}
          {ask.supervisor &&
            (["login", "password"] as const).map((field) => (
              <Labelled key={field} label={t(field === "login" ? "exp.supervisorLogin" : "exp.supervisorPassword")}>
                {(id) => (
                  <input
                    id={id}
                    type={field === "login" ? "text" : "password"}
                    autoComplete="off"
                    value={supervisor[field]}
                    onChange={(e) => {
                      setSupervisor({ ...supervisor, [field]: e.target.value });
                    }}
                  />
                )}
              </Labelled>
            ))}
        </Confirm>
      )}
    </>
  );
}
