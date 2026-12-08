import { useRef } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { Labeled } from "./Controls";
import { saveCsv } from "../../ui/csv";
import { COLUMNS, decode, separatorOf } from "./csv";
import type { EMPTY_IMPORT } from "./ImportWizard";
import { dateIn } from "./people";

type Form = typeof EMPTY_IMPORT;
interface Props {
  value: Form;
  error: string | null;
  onChange: (patch: Partial<Form>) => void;
}
const SEPARATORS = { ";": "semicolon", ",": "comma", "\t": "tab" } as const;

export function ImportSource({ value, error, onChange }: Props) {
  const t = useT();
  const { state, today } = useAccess();
  const input = useRef<HTMLInputElement>(null);
  const role = state.roles.find((r) => !r.global.unr)?.name ?? "";
  const read = async (file: File) => {
    try {
      const { encoding, text } = decode(new Uint8Array(await file.arrayBuffer()));
      onChange({ text: text.replace(/^﻿/, ""), file: t("access.import.file", { name: file.name, encoding }) });
    } catch {
      toast(t("access.import.unreadable"));
    }
  };
  const year = dateIn(365, today);
  const template = `${COLUMNS.join(";")}\r\nguard21;${t("access.import.sampleName")};guard21@example.com;1;${role};${role}=${year};;${year};1;0;local;`;
  return (
    <>
      <p className="acc-hint">{t("access.import.hint")}</p>
      {error && <div className="nt err">{error}</div>}
      <textarea
        className="acc-imp-ta"
        spellCheck={false}
        aria-label={t("access.import.text")}
        placeholder={template}
        value={value.text}
        onChange={(e) => onChange({ text: e.target.value, file: "" })}
      />
      <div className="acc-pwd" style={{ marginBlockStart: 8 }}>
        <Button small onClick={() => input.current?.click()}>
          {t("access.import.pickFile")}
        </Button>
        <input
          ref={input}
          type="file"
          hidden
          accept=".csv,.txt,text/csv,text/plain"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void read(file);
          }}
        />
        <span className="sub">{value.file || t("access.import.noFile")}</span>
        <span className="tfoot-gap" />
        <button type="button" className="lk lk-act" onClick={() => saveCsv("users-template.csv", template)}>
          {t("access.import.template")}
        </button>
      </div>
      <div className="g" style={{ marginBlockStart: 12 }}>
        <div>
          <label>{t("access.import.separator")}</label>
          <div className="sub">
            {value.text.trim() ? t(`access.import.${SEPARATORS[separatorOf(value.text)]}`) : "—"}
          </div>
        </div>
        <Labeled label={t("access.import.ifExists")}>
          {(id) => (
            <select
              id={id}
              value={value.existing}
              onChange={(e) => onChange({ existing: e.target.value === "update" ? "update" : "skip" })}
            >
              <option value="skip">{t("access.import.skip")}</option>
              <option value="update">{t("access.import.update")}</option>
            </select>
          )}
        </Labeled>
      </div>
      <label className="acc-chk" style={{ marginBlockStart: 8 }}>
        <input type="checkbox" checked={value.header} onChange={(e) => onChange({ header: e.target.checked })} />{" "}
        {t("access.import.header")}
      </label>
    </>
  );
}
