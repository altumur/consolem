import { ApiError } from "../../../core/api/problem";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";

/** Отказ активации словами. */
export function useErrorText() {
  const t = useT();
  const problem = useProblemText();
  return (error: unknown) => {
    const { code, field, params } = (error instanceof ApiError && error.problem) || {};
    if (params?.["reason"] === "unknownSerial") return t("lic.err.unknownSerial");
    if (code === "IDENTIFIER_TAKEN") return t(field === "fileId" ? "lic.err.fileTaken" : "lic.err.serialTaken");
    if (code === "FILE_EXPIRED") return t("lic.err.fileExpired");
    if (code === "SERVER_OFFLINE" && field === "domainId") return t("lic.err.serverOffline");
    return problem(error);
  };
}
