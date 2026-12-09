import { useQueryClient } from "@tanstack/react-query";
import { useId, useState, type ReactNode } from "react";
import { createAction } from "../core/api/action";
import { createUnits } from "../core/api/gen/contract";
import type {
  CreatableItemsItem,
  ProblemError,
  Unit,
  UnitsCreateRequest,
  UnitsCreateResult,
} from "../core/api/gen/contract.schemas";
import { ApiError } from "../core/api/problem";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useText } from "../core/i18n/useText";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { toast } from "../ui/toasts";
import { ParamsForm } from "./ParamsForm";
import { useFieldError } from "./errorText";
import { asFields, defaults } from "./schema";
import { useFieldText } from "./useFieldText";

export type Offer = CreatableItemsItem;
interface Props {
  title: string;
  parent: Unit;
  offer: readonly Offer[];
  /** Плагин: выбирают модуль, перед ним — сервер */
  plugin?: { lead: ReactNode; note: ReactNode; busy: boolean };
  onClose: () => void;
  onCreated: (unit: Unit) => void;
}
/** Окно нового объекта: вид, имя и поля по схеме вида. */
export function AddForm({ title, parent, offer, plugin, onClose, onCreated }: Props) {
  const t = useT();
  const text = useText();
  const problemText = useProblemText();
  const fieldText = useFieldText();
  const errorText = useFieldError();
  const client = useQueryClient();
  const system = useSystem();
  const kindId = useId();
  const nameId = useId();
  const [typed, setTyped] = useState<{ kind: string; values: Record<string, unknown> }>({ kind: "", values: {} });
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<readonly ProblemError[]>([]);
  const [busy, setBusy] = useState(false);
  // Камеру с записью по движению добавляют и здесь: правило ей заводит сервер
  const rules = system.feature("autoRules") ? { autoRules: true } : undefined;
  const [create] = useState(() =>
    createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body, rules)),
  );
  // Выбранного вида здесь может уже не быть: тогда первый доступный
  const picked = offer.find((x) => x.allowed && x.kind === typed.kind) ?? offer.find((x) => x.allowed) ?? null;
  const kind = picked?.kind ?? "";
  const info = system.kinds.get(kind);
  const schema = asFields(picked?.schema ?? info?.schema);
  const values = typed.kind === kind ? typed.values : defaults(schema);
  const isRoot = info?.createParents?.includes(parent.kind) === false;
  const domainId = parent.domainId ?? (isOf(system, parent.kind, "core.domain/1") ? parent.uid : null);
  const submit = async () => {
    setBusy(true);
    try {
      const { done, failed } = await create({
        items: [
          {
            kind,
            parentId: isRoot ? null : parent.uid,
            properties:
              isRoot && isOf(system, parent.kind, "vms.server/1") ? { ...values, serverId: parent.uid } : values,
            ...(domainId !== null && { domainId }),
            ...(name.trim() && { name: name.trim() }),
          },
        ],
      });
      const refused = failed[0];
      if (refused) {
        const list = refused.errors ?? [refused];
        setErrors(list);
        // Отказ поля — словами поля, как под ним: «Заголовок: обязательно»
        const field = list.find((e) => /^\/(items\/0\/)?properties\//.test(e.field ?? ""));
        const prop = field?.field?.split("/").at(-1) ?? "";
        toast(
          field
            ? t("field.error", { label: fieldText.label(prop, schema.properties?.[prop]), why: errorText(field) })
            : problemText(refused),
        );
        return;
      }
      const unit = done[0]?.units[0];
      void client.invalidateQueries({ queryKey: ["tree"] });
      if (unit) {
        toast(t("card.added", { name: unit.name }));
        onCreated(unit);
      }
      onClose();
    } catch (e) {
      const problem = e instanceof ApiError ? e.problem : null;
      if (problem?.errors) setErrors(problem.errors);
      else if (problem?.field) setErrors([problem]);
      else toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  // Отказ, который не про поле формы
  const loose = errors.find((e) => !/^\/(items\/0\/)?(properties|name)/.test(e.field ?? ""));
  const module = (code: string) => system.kinds.get(code)?.origin?.plugin;
  return (
    <Dialog
      wide
      title={title}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button primary busy={busy || plugin?.busy === true} disabled={!picked} onClick={() => void submit()}>
            {t("card.create")}
          </Button>
        </>
      }
    >
      <div className="g">
        {plugin?.lead}
        {picked && (
          <>
            <div>
              <label htmlFor={kindId}>{t(plugin ? "card.module" : "card.kindField")}</label>
              <select
                id={kindId}
                value={kind}
                onChange={(e) => {
                  const next = offer.find((x) => x.kind === e.target.value);
                  const nextSchema = next?.schema ?? system.kinds.get(e.target.value)?.schema;
                  setTyped({ kind: e.target.value, values: defaults(asFields(nextSchema)) });
                  setErrors([]);
                }}
              >
                {offer.map((x) => (
                  <option key={x.kind} value={x.kind} disabled={!x.allowed}>
                    {[
                      text(system.kinds.get(x.kind)?.label) || x.kind,
                      plugin && module(x.kind) ? ` (${module(x.kind)})` : "",
                      x.allowed ? "" : ` — ${problemText({ code: x.reason ?? "INTERNAL", params: x.params })}`,
                    ].join("")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={nameId}>{t("card.name")}</label>
              <input
                id={nameId}
                type="text"
                value={name}
                placeholder={t("card.nameByServer")}
                className={errors.some((e) => e.field?.endsWith("/name")) ? "bad sf-bad" : undefined}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <ParamsForm
              schema={schema}
              values={values}
              errors={errors}
              domainId={domainId}
              onChange={(v) => {
                setTyped({ kind, values: v });
                setErrors([]);
              }}
            />
          </>
        )}
      </div>
      {loose && <div className="nt bk-warn">{problemText(loose)}</div>}
      {picked ? (
        <p className="sub" style={{ marginBlockStart: 10 }}>
          {isRoot ? t("card.addNote") : t("card.addNoteUnder", { name: parent.name })}
        </p>
      ) : (
        plugin?.note
      )}
    </Dialog>
  );
}
