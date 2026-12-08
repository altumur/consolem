import { useId } from "react";
import { useMutation } from "@tanstack/react-query";
import { requestLicenseActivation, uploadFile } from "../../../core/api/gen/contract";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { useErrorText } from "./useErrorText";
import { useDownload } from "./useLicenses";
import { type Props } from "./StepKey";

type PartProps = Pick<Props, "source" | "busy" | "onChange">;

/** Файл уходит на сервер сразу: активация потом называет его номер. */
export function PickFile({ label, source, busy, onChange }: PartProps & { label: string }) {
  const t = useT();
  const errorText = useErrorText();
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { id } = await uploadFile(
        file,
        { name: file.name },
        { headers: { "Content-Type": file.type || "text/plain" } },
      );
      return { id, name: file.name };
    },
    onSuccess: (file) => {
      onChange({ file });
    },
  });
  const off = busy || upload.isPending;
  return (
    <>
      <div className="lw-file">
        <label className={off ? "btn dis" : "btn"}>
          <Icon name="paperclip" />
          {source.file ? t("lic.wz.otherFile") : label}
          <input
            type="file"
            hidden
            accept=".lic,.key,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              onChange({ file: null });
              upload.mutate(file);
            }}
          />
        </label>
        <span className={source.file ? undefined : "sub"}>
          {upload.isPending
            ? t("lic.wz.uploading", { x: upload.variables.name })
            : (source.file?.name ?? t("lic.wz.noFile"))}
        </span>
      </div>
      {upload.error && (
        <p className="lw-err" role="alert">
          {errorText(upload.error)}
        </p>
      )}
    </>
  );
}

/** Без интернета: файл запроса → сайт активации на другом компьютере → файл ключа. */
export function Offline({ source, busy, domains, onChange }: PartProps & { domains: readonly Unit[] }) {
  const t = useT();
  const errorText = useErrorText();
  const download = useDownload();
  const id = useId();
  const { domain, free, request } = source;
  const ask = useMutation({
    mutationFn: () => requestLicenseActivation({ domainId: domain, ...(free && { edition: "free" }) }),
    onSuccess: (file) => {
      onChange({ request: file });
      download(file.url, file.name);
    },
  });
  const off = busy || ask.isPending;
  return (
    <ol className="lw-off">
      <li>
        <b>{t("lic.wz.getRequest")}</b>
        <label className="lw-lab" htmlFor={id}>
          {t("lic.wz.domain")}
        </label>
        <select
          id={id}
          value={domain}
          disabled={off}
          onChange={(e) => {
            onChange({ domain: e.target.value, request: null });
          }}
        >
          {domains.map((d) => (
            <option key={d.uid} value={d.uid}>
              {d.name}
            </option>
          ))}
        </select>
        <label className="lw-nl lw-req-free">
          <input
            type="checkbox"
            checked={free}
            disabled={off}
            onChange={(e) => {
              onChange({ free: e.target.checked, request: null });
            }}
          />
          {t("lic.free")}
        </label>
        <div className="lw-file">
          {request ? (
            <>
              <span>
                <Icon name="file-text" />
                {request.name}
              </span>
              <button
                type="button"
                className="lk lk-act"
                onClick={() => {
                  download(request.url, request.name);
                }}
              >
                {t("lic.wz.again")}
              </button>
            </>
          ) : (
            <Button
              disabled={off}
              onClick={() => {
                ask.mutate();
              }}
            >
              <Icon name="download" />
              {t("lic.wz.getRequest")}
            </Button>
          )}
        </div>
        {ask.error && (
          <p className="lw-err" role="alert">
            {errorText(ask.error)}
          </p>
        )}
        <p className="sub">{t("lic.wz.requestHint")}</p>
      </li>
      <li>
        <b>{t("lic.wz.getKey")}</b>
        <p className="sub">{t(free ? "lic.wz.getKeyFree" : "lic.wz.getKeyHint")}</p>
      </li>
      <li>
        <b>{t("lic.wz.chooseKey")}</b>
        <PickFile label={t("lic.wz.pickKey")} source={source} busy={busy} onChange={onChange} />
      </li>
    </ol>
  );
}
