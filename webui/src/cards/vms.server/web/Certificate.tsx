import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { runUnitAction } from "../../../core/api/gen/contract";
import type { Unit, WebCertificate } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { unitKey } from "../../../core/units/queries";
import { unitActions } from "../../../form/Commands";
import { asFields } from "../../../form/schema";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { CertificateInfo } from "./CertificateInfo";
import { certificateOf } from "./web";

const SET = "webcert.set";
const REMOVE = "webcert.remove";
const MAX = 65536;
const PARTS = ["certificate", "privateKey"] as const;
type Part = (typeof PARTS)[number];
interface Source {
  name: string;
  /** PEM с этого компьютера или путь на сервере */
  text: string;
}
interface Files {
  onServer: boolean;
  certificate?: Source | undefined;
  privateKey?: Source | undefined;
}
interface Checked {
  files: Files;
  info?: WebCertificate;
  error?: string;
}

function paramsOf({ onServer, certificate, privateKey }: Files) {
  if (onServer) return { certificatePath: certificate?.text, privateKeyPath: privateKey?.text };
  return { certificate: certificate?.text, privateKey: privateKey?.text, certificateName: certificate?.name };
}

/**
 * Сертификат HTTPS. Ключ нельзя держать в черновике: план и операция хранят свои шаги,
 * поэтому файлы уходят на сервер сразу, после вопроса.
 */
export function Certificate({ unit }: { unit: Unit }) {
  const t = useT();
  const client = useQueryClient();
  const problemText = useProblemText();
  const { kinds, can } = useSystem();
  const [files, setFiles] = useState<Files>({ onServer: false });
  const [checked, setChecked] = useState<Checked | null>(null);
  const [asked, setAsked] = useState<"set" | "remove" | null>(null);
  const [busy, setBusy] = useState(false);
  const { uid, name } = unit;
  const kind = kinds.get(unit.kind);
  const set = can("runUnitAction") && kind ? unitActions(kind).find((a) => a.id === SET) : undefined;
  const canRemove = can("runUnitAction") && !!kind && unitActions(kind).some((a) => a.id === REMOVE);
  const stored = certificateOf(unit);
  const picked = files.certificate !== undefined || files.privateKey !== undefined;
  const pair = files.certificate !== undefined && files.privateKey !== undefined;
  // Итог проверки прежних файлов к новым не относится
  const result = checked?.files === files ? checked : null;
  const info = picked ? result?.info : stored;

  const call = async (action: string, params: Record<string, unknown>) => {
    const answer = await runUnitAction(uid, action, { idempotencyKey: crypto.randomUUID(), params });
    return "result" in answer ? answer.result : {};
  };
  const choose = async (next: Files) => {
    setFiles(next);
    // Прежние файлы больше не нужны: среди них закрытый ключ
    setChecked(null);
    if (!next.certificate || !next.privateKey) return;
    try {
      const result = await call(SET, { ...paramsOf(next), check: true });
      setChecked({ files: next, info: result as unknown as WebCertificate });
    } catch (e) {
      setChecked({ files: next, error: problemText(e) });
    }
  };
  const send = async (action: string, params: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await call(action, params);
      setFiles({ onServer: files.onServer });
      setChecked(null);
      toast(done);
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
      void client.invalidateQueries({ queryKey: unitKey(uid) });
    }
  };

  return (
    <section className="card">
      <div className="ch">
        {t("web.cert")}
        <span className="tfoot-gap" />
        {picked ? (
          <>
            <Button small onClick={() => void choose({ onServer: files.onServer })}>
              {t("common.cancel")}
            </Button>
            <Button small primary busy={busy} disabled={!result?.info} onClick={() => setAsked("set")}>
              {t("web.certSend")}
            </Button>
          </>
        ) : (
          stored &&
          canRemove && (
            <Button small busy={busy} onClick={() => setAsked("remove")}>
              {t("web.certRemove")}
            </Button>
          )
        )}
      </div>
      <div className="cb">
        {!picked && !stored && <div className="nt">{t("web.certNone")}</div>}
        {set && (
          <>
            {asFields(set.params).properties?.["certificatePath"] && (
              <Where onServer={files.onServer} onChange={(onServer) => void choose({ onServer })} />
            )}
            <div className="web-row">
              {PARTS.map((part) => (
                <Pick
                  key={`${part}${files.onServer}`}
                  part={part}
                  onServer={files.onServer}
                  source={files[part]}
                  stored={picked ? null : stored}
                  onPick={(source) => void choose({ ...files, [part]: source })}
                />
              ))}
            </div>
            {result?.error !== undefined && <div className="fld-err">{result.error}</div>}
            {picked && !pair && <p className="sub">{t(files.certificate ? "web.certNoKey" : "web.certNoCert")}</p>}
            {pair && !result && <p className="sub">{t("web.certChecking")}</p>}
            <p className="sub web-hint">
              {files.onServer ? t("web.certServerHint") : t("web.certHint", { name })} {t("web.certKinds")}
            </p>
          </>
        )}
        {info && <CertificateInfo info={info} />}
      </div>
      {asked === "set" && (
        <Confirm
          title={t("web.certAsk")}
          action={t("web.certSend")}
          onConfirm={() => void send(SET, paramsOf(files), t("web.certSent"))}
          onClose={() => setAsked(null)}
        >
          <p>{t("server.plan.web", { name, what: "web" })}</p>
          <p className="sub">{t("web.certNoUndo")}</p>
        </Confirm>
      )}
      {asked === "remove" && (
        <Confirm
          danger
          title={t("web.certRemoveAsk")}
          action={t("web.certRemove")}
          onConfirm={() => void send(REMOVE, {}, t("web.certRemoved"))}
          onClose={() => setAsked(null)}
        >
          <p>{t("web.certRemoveLoss")}</p>
          <p>{t("server.plan.web", { name, what: "web" })}</p>
        </Confirm>
      )}
    </section>
  );
}

function Where({ onServer, onChange }: { onServer: boolean; onChange: (onServer: boolean) => void }) {
  const t = useT();
  return (
    <div className="web-src" role="radiogroup" aria-label={t("web.where")}>
      <span className="sub">{t("web.where")}</span>
      {[false, true].map((v) => (
        <label key={String(v)}>
          <input type="radio" checked={onServer === v} onChange={() => onChange(v)} />
          {t(v ? "web.whereServer" : "web.wherePc")}
        </label>
      ))}
    </div>
  );
}

interface PickProps {
  part: Part;
  onServer: boolean;
  source: Source | undefined;
  /** Сертификат на сервере, пока не выбран новый */
  stored: WebCertificate | null;
  onPick: (source: Source | undefined) => void;
}
function Pick({ part, onServer, source, stored, onPick }: PickProps) {
  const t = useT();
  const key = part === "privateKey";
  if (onServer)
    return (
      <label className="web-f web-f-wide">
        {t(`web.${part}Path`)}
        <input
          type="text"
          placeholder={key ? "D:\\Certs\\privkey.pem" : "D:\\Certs\\fullchain.pem"}
          onBlur={(e) => {
            const text = e.target.value.trim();
            if (text !== (source?.text ?? "")) onPick(text ? { name: text, text } : undefined);
          }}
        />
      </label>
    );
  const read = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX) toast(t("web.certBig"));
    else onPick({ name: file.name, text: await file.text() });
  };
  const name = source?.name ?? (stored && (key ? t("web.keyStored") : (stored.fileName ?? t("web.certStored"))));
  return (
    <div className="web-f web-f-wide">
      <label>{t(`web.${part}`)}</label>
      <div className="web-file">
        {name ? (
          <span className="web-file-n">
            <Icon name={key && !source ? "lock" : "file-text"} /> {name}
          </span>
        ) : (
          <span className="sub">{t("web.noFile")}</span>
        )}
        <label className="btn s web-file-b">
          {t(name ? "web.otherFile" : "web.pickFile")}
          <input
            type="file"
            hidden
            accept=".pem,.crt,.cer,.key"
            aria-label={t(`web.${part}`)}
            onChange={(e) => {
              void read(e.target.files?.[0]);
              // Тот же файл можно выбрать ещё раз
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </div>
  );
}
