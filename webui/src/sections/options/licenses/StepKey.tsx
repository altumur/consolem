import { useMutation } from "@tanstack/react-query";
import { createLicenseKey, requestLicenseActivation, uploadFile } from "../../../core/api/gen/contract";
import type { LicenseActivationFile, LicenseKey, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { cardOf } from "./model";
import { useErrorText } from "./useErrorText";
import { useDownload } from "./useLicenses";
import { productOf, type Words } from "./useWords";

/** Откуда ключ. */
export interface Source {
  way: "file" | "serial" | "free" | "offline";
  serial: string;
  file: { id: string; name: string } | null;
  /** Файл запроса без интернета: какого домена, бесплатной ли версии */
  domain: string;
  free: boolean;
  request: LicenseActivationFile | null;
}
export const EMPTY_SOURCE = { serial: "", file: null, free: false, request: null };

export const isReady = ({ way, serial, file }: Source) =>
  way === "free" || (way === "serial" ? serial.trim() !== "" : file !== null);

export const activate = ({ way, serial, file }: Source) =>
  createLicenseKey(
    way === "serial" ? { serial: serial.trim() } : way === "free" ? { edition: "free" } : { fileId: file?.id ?? "" },
  );

interface Props {
  licenseKey: LicenseKey | null;
  isNew: boolean;
  domains: readonly Unit[];
  words: Words;
  busy: boolean;
  source: Source;
  onChange: (values: Partial<Source>) => void;
}
export function StepKey({ licenseKey, isNew, domains, words, busy, source, onChange }: Props) {
  const t = useT();
  const { can } = useSystem();
  if (licenseKey) {
    const { features } = cardOf(licenseKey, domains);
    return (
      <>
        {isNew && (
          <div className="nt ok" role="status">
            {t("lic.wz.activated")}
          </div>
        )}
        <dl className="wz-kv">
          <dt>{t("lic.wz.step.key")}</dt>
          <dd>{licenseKey.serial}</dd>
          <dt>{t("lic.product")}</dt>
          <dd>{productOf(licenseKey)}</dd>
          <dt>{t("lic.expires")}</dt>
          <dd>{words.expires(licenseKey)}</dd>
          <dt>{t("opt.page.lic")}</dt>
          <dd>{features.map((f) => `${words.feature(f)} ${words.total(f)}`).join(", ") || "—"}</dd>
        </dl>
      </>
    );
  }
  const upload = can("uploadFile");
  const ways: Source["way"][] = [
    ...(upload ? (["file"] as const) : []),
    "serial",
    "free",
    ...(upload && can("requestLicenseActivation") ? (["offline"] as const) : []),
  ];
  return (
    <>
      <div className="rl-opts">
        {ways.map((way) => (
          <label key={way} className={source.way === way ? "rl-opt on" : "rl-opt"}>
            <input
              type="radio"
              name="license-source"
              checked={source.way === way}
              disabled={busy}
              onChange={() => {
                onChange({ way, file: null, request: null });
              }}
            />
            <span>
              <b>{t(`lic.wz.way.${way}`)}</b>
              <small>{t(`lic.wz.way.${way}.hint`)}</small>
            </span>
          </label>
        ))}
      </div>
      {source.way === "file" && <PickFile source={source} busy={busy} onChange={onChange} />}
      {source.way === "serial" && (
        <>
          <label>
            <span className="lw-lab">{t("lic.serial")}</span>
            <input
              className="lw-serial"
              autoComplete="off"
              spellCheck={false}
              value={source.serial}
              onChange={(e) => {
                onChange({ serial: e.target.value });
              }}
            />
          </label>
          <p className="sub">{t("lic.wz.serialHint")}</p>
        </>
      )}
      {source.way === "free" && <p className="sub">{t("lic.wz.freeHint")}</p>}
      {source.way === "offline" && <Offline source={source} busy={busy} domains={domains} onChange={onChange} />}
      <p className="sub">{t("lic.wz.keyHint")}</p>
    </>
  );
}

type PartProps = Pick<Props, "source" | "busy" | "onChange">;

/** Файл уходит на сервер сразу: активация потом называет его номер. */
function PickFile({ source, busy, onChange }: PartProps) {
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
          {t(source.file ? "lic.wz.otherFile" : "lic.wz.pickFile")}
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
function Offline({ source, busy, domains, onChange }: PartProps & { domains: readonly Unit[] }) {
  const t = useT();
  const errorText = useErrorText();
  const download = useDownload();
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
        <label>
          <span className="lw-lab">{t("lic.wz.domain")}</span>
          <select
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
        </label>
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
        <PickFile source={source} busy={busy} onChange={onChange} />
      </li>
    </ol>
  );
}
