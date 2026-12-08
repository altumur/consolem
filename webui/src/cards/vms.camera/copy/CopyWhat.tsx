import type { ReactNode } from "react";
import { modelOf } from "../../../core/units/modelOf";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNames } from "../../../form/RefField";
import { asFields } from "../../../form/schema";
import { useDetectorKinds } from "../rec/JobFields";
import { isRecordMode } from "../rec/recording";
import { GROUPS, type Group } from "./copy";

interface WhatProps {
  source: Unit;
  archive: Unit | undefined;
  value: ReadonlySet<Group>;
  onChange: (next: ReadonlySet<Group>) => void;
}
/** «Что копировать». */
export function CopyWhat({ source, archive, value, onChange }: WhatProps) {
  const t = useT();
  const { kinds } = useSystem();
  const known = asFields(kinds.get(source.kind)?.schema).properties ?? {};
  const { recordMode, preRecordSec, res, fps, overlayTexts, enabled, login, serverId } = source.properties;
  const folders = source.folders ?? [];
  const server = typeof serverId === "string" ? serverId : "";
  const names = useNames([...folders, ...(server ? [server] : [])]);
  const serverName = names.get(server) ?? "";
  const texts = Array.isArray(overlayTexts) ? overlayTexts.length : 0;
  const size = [res, fps !== undefined && t("copy.fps", { n: Number(fps) })].filter(Boolean).join(" · ");
  const about: Record<Group, { has: boolean; text: string; tag?: string }> = {
    archive: {
      has: archive !== undefined,
      text: archive?.name ?? t("copy.noArchive"),
      ...(archive?.parentId && serverName !== "" && { tag: t("copy.onlyServer", { name: serverName }) }),
    },
    record: {
      has: true,
      text: t("copy.record", {
        mode: t(`rec.mode.${isRecordMode(recordMode) ? recordMode : "none"}`),
        n: typeof preRecordSec === "number" ? preRecordSec : 5,
      }),
    },
    video: { has: size !== "", text: size || "—", tag: t("copy.onlyModel") },
    overlay: { has: texts > 0, text: texts ? t("copy.texts", { n: texts }) : t("copy.noTexts") },
    enabled: { has: true, text: t(enabled === false ? "common.off" : "common.on") },
    folders: {
      has: folders.length > 0,
      text: folders.length ? folders.map((f) => names.get(f) ?? f).join(", ") : t("copy.noFolders"),
    },
    login: { has: typeof login === "string" && login !== "", text: t("copy.loginText") },
  };
  const fields: Partial<Record<Group, string>> = {
    archive: "archiveId",
    video: "res",
    overlay: "overlayTexts",
    login: "login",
  };
  return (
    <section className="cp-col">
      <StepTitle n={1}>{t("copy.what")}</StepTitle>
      <div className="cp-scroll">
        {GROUPS.filter((g) => !fields[g] || known[fields[g]]).map((g) => {
          const { has, text, tag } = about[g];
          return (
            <label key={g} className={has ? "cp-group" : "cp-group off"} title={text}>
              <input
                type="checkbox"
                checked={value.has(g)}
                disabled={!has}
                onChange={(e) => {
                  const next = new Set(value);
                  if (e.target.checked) next.add(g);
                  else next.delete(g);
                  onChange(next);
                }}
              />
              <span>
                <b>{t(`copy.group.${g}`)}</b>
                {tag && <span className="bk-hint-inline"> {tag}</span>}
                <small>{text}</small>
              </span>
            </label>
          );
        })}
      </div>
      <p className="sub cp-src">
        {t("copy.source", { source: [modelOf(source), serverName].filter(Boolean).join(", ") || "—" })}{" "}
        {t("copy.archiveNote")}
      </p>
    </section>
  );
}

interface DetectorsProps {
  all: Unit[];
  value: Unit[];
  onChange: (next: Unit[]) => void;
}
export function CopyDetectors({ all, value, onChange }: DetectorsProps) {
  const t = useT();
  const kinds = useDetectorKinds();
  const uids = new Set(value.map((d) => d.uid));
  const every = value.length === all.length;
  return (
    <section className="cp-col">
      <StepTitle n={2}>
        {t("copy.detectors")}
        <span className="cp-h-cnt">{t("copy.of", { n: value.length, all: all.length })}</span>
      </StepTitle>
      <label className="cp-tools cp-all">
        <input type="checkbox" checked={every} onChange={() => onChange(every ? [] : all)} />
        <span>{t("copy.allDetectors")}</span>
      </label>
      <div className="cp-det-list">
        {all.map((d) => {
          const { detectorKind, sensitivity, builtin } = d.properties;
          return (
            <label key={d.uid} className="cp-det">
              <input
                type="checkbox"
                checked={uids.has(d.uid)}
                onChange={(e) => onChange(e.target.checked ? [...value, d] : value.filter((x) => x.uid !== d.uid))}
              />
              <span className="cp-det-nm">
                {d.name}
                <small>
                  {[
                    typeof detectorKind === "string" && kinds.label(detectorKind),
                    typeof sensitivity === "number" && t("copy.sensitivity", { n: sensitivity }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
              <span className={builtin === true ? "cp-det-tag bi" : "cp-det-tag"}>
                {t(builtin === true ? "copy.builtin" : "copy.onServer")}
              </span>
            </label>
          );
        })}
      </div>
      <p className="sub cp-src">{t("copy.detectorsNote")}</p>
    </section>
  );
}

export function StepTitle({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="cp-h">
      <span className="cp-step">{n}</span>
      {children}
    </div>
  );
}
