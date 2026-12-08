import { useRef } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { saveCsv } from "../../ui/csv";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { Labeled } from "./Controls";
import { COLUMNS, decode, separatorOf } from "./csv";
import { dateIn } from "./people";
import type { Forms } from "./wizardStore";

type Form = Forms["import"];
interface Props {
  value: Form;
  error: string | null;
  onChange: (patch: Partial<Form>) => void;
}
export const SEPARATORS = { ";": "semicolon", ",": "comma", "\t": "tab" } as const;

export function ImportSource({ value, error, onChange }: Props) {
  const t = useT();
  const { today } = useAccess();
  const input = useRef<HTMLInputElement>(null);
  const read = async (file: File) => {
    try {
      const { encoding, text } = decode(new Uint8Array(await file.arrayBuffer()));
      onChange({ text: text.replace(/^﻿/, ""), file: file.name, encoding });
    } catch {
      toast(t("access.import.unreadable"));
    }
  };
  const until = dateIn(365, today);
  const term = `${t("access.import.sampleRole")}=${until}`;
  const sample = t("access.import.sample");
  const template = [
    COLUMNS.join(";"),
    `${sample};local;`,
    `${t("access.import.sample2", { term, until })};local;`,
  ].join("\r\n");
  const hint = [COLUMNS.slice(0, 10).join(";"), sample, t("access.import.sample2", { term: "", until: "" })].join("\n");
  return (
    <>
      <p className="acc-hint">{t("access.import.hint")}</p>
      {error && <div className="nt err">{error}</div>}
      <textarea
        className="acc-imp-ta"
        spellCheck={false}
        aria-label={t("access.import.text")}
        placeholder={hint}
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
        <span className="sub" style={{ alignSelf: "center" }}>
          {value.file
            ? t("access.import.file", { name: value.file, encoding: value.encoding })
            : t("access.import.noFile")}
        </span>
        <button
          type="button"
          className="lk lk-act"
          style={{ marginInlineStart: "auto" }}
          onClick={() => saveCsv("users-template.csv", template)}
        >
          {t("access.import.template")}
        </button>
      </div>
      <div className="g" style={{ marginBlockStart: 12 }}>
        <div>
          <label>{t("access.import.separator")}</label>
          <div className="sub" style={{ padding: "6px 0" }}>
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
