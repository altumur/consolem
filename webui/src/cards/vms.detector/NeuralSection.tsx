import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { runUnitAction } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import type { Settings } from "../../form/detectors/family";
import { Help, Section, SegRow } from "../../form/detectors/rows";
import { useFieldError } from "../../form/errorText";
import { Switch } from "../../form/Field";
import { BrowseButton } from "../../form/files/BrowseButton";
import { useNames } from "../../form/RefField";
import type { FieldSchema } from "../../form/schema";
import { useSizeText } from "../../form/storage/size";
import { useFieldText } from "../../form/useFieldText";
import { Icon } from "../../ui/Icon";
import { serverOf } from "./MainFields";
import { NeuralPath } from "./NeuralPath";
import { NeuralProblem } from "./NeuralProblem";

/** Файл нейросети на сервере. */
interface Model {
  path: string;
  name: string;
  size: number;
  modifiedAt: string;
  processors?: string[];
  classes?: string[];
  input?: string;
}
function useModels(server: string | null, on: boolean) {
  const { kinds, can } = useSystem();
  const able = kinds.get("server")?.actions?.some((a) => a.id === "neural.listModels") === true;
  return useQuery({
    queryKey: ["neural.listModels", server],
    enabled: on && able && can("runUnitAction") && server !== null,
    // Сервер на Windows своих файлов не принимает: это его ответ, а не сбой
    retry: false,
    queryFn: async () => {
      const answer = await runUnitAction(server ?? "", "neural.listModels", {
        idempotencyKey: crypto.randomUUID(),
        params: {},
      });
      return "result" in answer ? ((answer.result as { items?: Model[] }).items ?? []) : [];
    },
  });
}

const PROCESSORS = ["cpu", "gpu", "npu"] as const;
const NAMES = { cpu: "CPU", gpu: "GPU NVIDIA", npu: "NPU Intel" } as const;
const INITIAL: Record<string, string> = { processor: "cpu", standard: "person" };
// Не путь: пункт списка «Указать путь вручную…»
const MANUAL = "@path";
const FILES = { label: "det.nn.fileType", extensions: [".ann"] } as const;

interface Props {
  unit: Unit;
  schema: FieldSchema;
  camera: Unit | null;
  settings: Settings;
}
/** Нейросеть трекера или нейрофильтр. */
export function NeuralSection({ unit, schema, camera, settings }: Props) {
  const t = useT();
  const fieldText = useFieldText();
  const filter = settings.family === "tracker";
  const name = filter ? "neuralFilter" : "neuralNet";
  const fields = schema.properties?.[name]?.properties;
  const server = serverOf(unit, camera);
  const own = fields?.["file"] !== undefined;
  const edits = useDrafts((s) => s.drafts[unit.uid])?.edits ?? [];
  // Поля правятся по одному, а значение раздела — объект целиком
  const typed = edits.filter((e) => e.path[1] === name && e.path.length === 3).map((e) => [e.path[2], e.value]);
  const value = { ...(settings.values[name] ?? {}), ...Object.fromEntries(typed) } as {
    file?: string | null;
    standard?: string;
    enabled?: boolean;
  } & {
    processor?: string;
  };
  const on = !filter || value.enabled === true;
  const { data: models = [], refetch } = useModels(server, own && on);
  const serverName = useNames(server === null ? [] : [server]).get(server ?? "") ?? "";
  const errorText = useFieldError();
  const bad = useDrafts((s) => s.errors[unit.uid])?.find((e) => e.field?.startsWith(`/properties/${name}`));
  const [manual, setManual] = useState(false);
  if (!fields) return null;
  const { locked } = settings;
  const saved = unit.properties[name] as Record<string, unknown> | null | undefined;
  // Поля на сервере нет: вернуться к умолчанию — снять правку, а не записать его
  const set = (field: string, v: unknown) => {
    const initial = saved?.[field] === undefined && INITIAL[field] === v;
    editUnit(unit, ["properties", name, field], initial ? undefined : v);
  };
  const file = value.file ?? "";
  const model = models.find((m) => m.path === file);
  const misfit = model?.processors?.includes(value.processor ?? "cpu") === false;
  const dir = models[0]?.path.slice(0, -(models[0].name.length + 1));
  const standard = fields["standard"] ?? {};
  const found = value.standard ?? "person";
  const what = fieldText.value(standard, found);
  return (
    <Section title={t(filter ? "det.neuralFilter" : "det.neuralNet")}>
      {filter && (
        <div className="dw-f nn-sw">
          <label className="dw-swl">
            <Switch on={on} labelId="nnOn" disabled={locked} onChange={() => set("enabled", !on)} />
            <span id="nnOn">{t("det.nn.on")}</span>
          </label>
          <Help>{t("det.nn.filterHelp")}</Help>
        </div>
      )}
      {on && (
        <>
          <div className="dw-f">
            <label htmlFor="nnFile">{t(filter ? "det.nn.filterFile" : "det.nn.file")}</label>
            <div className="sp-inl">
              <select
                id="nnFile"
                className="nn-sel"
                value={manual ? MANUAL : file}
                disabled={locked}
                onChange={({ target }) => {
                  setManual(target.value === MANUAL);
                  if (target.value !== MANUAL) set("file", target.value || null);
                }}
              >
                <option value="">{t(filter ? "det.nn.pick" : "det.nn.std")}</option>
                {own && (
                  <optgroup label={t("det.nn.group", { name: serverName })}>
                    {models.map((m) => (
                      <option key={m.path} value={m.path}>
                        {[m.name, m.classes?.join(", ")].filter(Boolean).join(" — ")}
                      </option>
                    ))}
                  </optgroup>
                )}
                {file && !model && <option value={file}>{file}</option>}
                {own && <option value={MANUAL}>{t("det.nn.manual")}</option>}
              </select>
              {own && !locked && (
                <BrowseButton
                  mode="file"
                  source={{ serverId: server }}
                  start={file}
                  type={FILES}
                  onPick={(path) => {
                    setManual(false);
                    set("file", path);
                  }}
                />
              )}
            </div>
            {manual && (
              <NeuralPath
                server={server}
                serverName={serverName}
                dir={dir}
                file={file}
                locked={locked}
                onChange={(path) => set("file", path || null)}
              />
            )}
            <p className="sub dw-help nn-scan" hidden={manual}>
              {own ? (
                <FormattedMessage
                  id={dir ? "det.nn.scanIn" : "det.nn.scan"}
                  values={{
                    dir: dir ?? "",
                    a: (p) => (
                      <button type="button" className="lk" onClick={() => void refetch()}>
                        {p}
                      </button>
                    ),
                  }}
                />
              ) : (
                t("det.nn.linux")
              )}
            </p>
          </div>
          {misfit && (
            <NeuralProblem
              file={model.name}
              works={PROCESSORS.filter((p) => model.processors?.includes(p)).map((p) => ({ id: p, name: NAMES[p] }))}
              onChoose={(p) => set("processor", p)}
            />
          )}
          {bad && !misfit && (
            <div className="nt err nn-err" role="alert">
              {errorText(bad)}
            </div>
          )}
          {model && <ModelCard model={model} />}
          {!filter && !file && (
            <div className="nn-card">
              <div className="nn-card-h">
                <Icon name="server" />
                <b>{t("det.nn.stdShort")}</b>
              </div>
              <div className="dw-f">
                <label htmlFor="nnWhat">{t("det.nn.what")}</label>
                <select id="nnWhat" value={found} disabled={locked} onChange={(e) => set("standard", e.target.value)}>
                  {(standard.enum ?? []).map((k) => (
                    <option key={String(k)} value={String(k)}>
                      {fieldText.value(standard, String(k))}
                    </option>
                  ))}
                </select>
              </div>
              <dl className="nn-dl">
                <dt>{t("det.nn.fileWord")}</dt>
                <dd>
                  <span className="sub">{t("det.nn.bySrv")}</span>
                </dd>
                <dt>{t("det.nn.objects")}</dt>
                <dd>{what}</dd>
              </dl>
            </div>
          )}
          <SegRow
            label={t("det.nn.proc")}
            help={t("det.nn.procHelp")}
            disabled={locked}
            value={PROCESSORS.find((p) => p === value.processor) ?? "cpu"}
            options={PROCESSORS.map((p) => [p, NAMES[p]] as const)}
            onChange={(p) => set("processor", p)}
          />
        </>
      )}
    </Section>
  );
}

function ModelCard({ model }: { model: Model }) {
  const t = useT();
  const intl = useIntl();
  const size = useSizeText();
  const { name, path, classes, processors, input } = model;
  const rows = [
    { id: "objects", label: t("det.nn.objects"), value: classes?.join(", ") },
    {
      id: "proc",
      label: t("det.nn.proc"),
      value: processors?.map((p) => NAMES[p as keyof typeof NAMES]).join(", "),
    },
    { id: "input", label: t("det.nn.input"), value: input?.replace("x", " × ") },
    {
      id: "file",
      label: t("det.nn.fileWord"),
      value: `${size(model.size)} · ${intl.formatDate(model.modifiedAt, { dateStyle: "short" })}`,
    },
  ];
  return (
    <div className="nn-card">
      <div className="nn-card-h">
        <Icon name="file-text" />
        <b>{name}</b>
        <span className="sub">{path.slice(0, -(name.length + 1))}</span>
      </div>
      <dl className="nn-dl">
        {rows
          .filter((r) => r.value)
          .map((r) => (
            <div key={r.id} style={{ display: "contents" }}>
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}
