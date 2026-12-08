import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { createAction } from "../core/api/action";
import { createUnits, getCreatable } from "../core/api/gen/contract";
import type { ProblemError, Unit, UnitsCreateRequest, UnitsCreateResult } from "../core/api/gen/contract.schemas";
import { ApiError } from "../core/api/problem";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useText } from "../core/i18n/useText";
import { isOf } from "../core/kinds/abilities";
import type { System } from "../core/kinds/system";
import { useSystem } from "../core/kinds/SystemProvider";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { toast } from "../ui/toasts";
import { ParamsForm } from "./ParamsForm";
import { asFields, defaults } from "./schema";

/** Виды, которые оператор создаёт под объектом этого вида. */
export function kindsUnder({ kinds, can }: System, kind: string): string[] {
  if (!can("createUnits")) return [];
  return [...kinds.values()]
    .filter((k) => k.capabilities?.includes("create") && k.createParents?.includes(kind))
    .map((k) => k.kind);
}

/** Можно ли что-то создать под объектом. */
export const canAddUnder = (system: System, kind: string) =>
  kindsUnder(system, kind).length > 0 ||
  (system.kinds.get(kind)?.dynamicCreate === true && system.can("createUnits") && system.can("getCreatable"));

/** Новый объект по схеме вида. Создаёт сразу, без плана. */
export function AddDialog({
  parent,
  only,
  kinds,
  onClose,
  onCreated,
}: {
  parent: Unit;
  /** Создать только объект этого профиля */
  only?: string;
  /** Создать только эти виды; среди них бывают корневые: их сервер или домен — сам объект */
  kinds?: readonly string[];
  onClose: () => void;
  onCreated: (unit: Unit) => void;
}) {
  const t = useT();
  const system = useSystem();
  const problemText = useProblemText();
  const offer = useQuery({
    queryKey: ["creatable", parent.uid],
    staleTime: 0,
    queryFn: async () =>
      system.can("getCreatable")
        ? (await getCreatable(parent.uid)).items
        : kindsUnder(system, parent.kind).map((kind) => ({ kind, allowed: true, reason: undefined })),
  });
  const under = kindsUnder(system, parent.kind);
  const items = [
    ...(offer.data ?? []).filter((x) => (!only || isOf(system, x.kind, only)) && (!kinds || kinds.includes(x.kind))),
    ...(kinds ?? []).filter((k) => !under.includes(k)).map((kind) => ({ kind, allowed: true, reason: undefined })),
  ];
  const allowed = items.filter((x) => x.allowed).map((x) => x.kind);
  if (allowed.length) return <AddForm parent={parent} kinds={allowed} onClose={onClose} onCreated={onCreated} />;
  const reason = offer.error ?? (items[0]?.reason && { code: items[0].reason });
  return (
    <Dialog
      title={t("card.addUnder", { name: parent.name })}
      onClose={onClose}
      foot={<Button onClick={onClose}>{t("common.close")}</Button>}
    >
      {offer.isPending
        ? t("common.loading")
        : reason
          ? t("card.noAdd", { reason: problemText(reason) })
          : t("card.nothingToAdd")}
    </Dialog>
  );
}

function AddForm({
  parent,
  kinds,
  onClose,
  onCreated,
}: {
  parent: Unit;
  kinds: string[];
  onClose: () => void;
  onCreated: (unit: Unit) => void;
}) {
  const t = useT();
  const text = useText();
  const problemText = useProblemText();
  const client = useQueryClient();
  const system = useSystem();
  const kindId = useId();
  const nameId = useId();
  const schemaOf = (kind: string) => asFields(system.kinds.get(kind)?.schema);
  const [kind, setKind] = useState(kinds[0] ?? "");
  const [name, setName] = useState("");
  const [values, setValues] = useState(() => defaults(schemaOf(kinds[0] ?? "")));
  const [errors, setErrors] = useState<readonly ProblemError[]>([]);
  const [busy, setBusy] = useState(false);
  // Камеру с записью по движению добавляют и здесь: правило ей заводит сервер
  const rules = system.feature("autoRules") ? { autoRules: true } : undefined;
  const [create] = useState(() =>
    createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body, rules)),
  );
  const domainId = parent.domainId ?? (isOf(system, parent.kind, "core.domain/1") ? parent.uid : null);
  const isRoot = (k: string) => system.kinds.get(k)?.createParents?.includes(parent.kind) === false;
  const submit = async () => {
    setBusy(true);
    try {
      const { done, failed } = await create({
        items: [
          {
            kind,
            parentId: isRoot(kind) ? null : parent.uid,
            properties:
              isRoot(kind) && isOf(system, parent.kind, "vms.server/1") ? { ...values, serverId: parent.uid } : values,
            ...(domainId !== null && { domainId }),
            ...(name.trim() && { name: name.trim() }),
          },
        ],
      });
      const refused = failed[0];
      if (refused) {
        setErrors(refused.errors ?? [refused]);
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
  return (
    <Dialog
      wide
      title={t("card.addUnder", { name: parent.name })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button primary busy={busy} onClick={() => void submit()}>
            {t("card.create")}
          </Button>
        </>
      }
    >
      <div className="g">
        <div>
          <label htmlFor={kindId}>{t("card.kindField")}</label>
          <select
            id={kindId}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setValues(defaults(schemaOf(e.target.value)));
              setErrors([]);
            }}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {text(system.kinds.get(k)?.label) || k}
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
            onChange={(e) => {
              setName(e.target.value);
            }}
          />
        </div>
        <ParamsForm
          schema={schemaOf(kind)}
          values={values}
          errors={errors}
          domainId={domainId}
          onChange={(v) => {
            setValues(v);
            setErrors([]);
          }}
        />
      </div>
      {loose && <div className="nt bk-warn">{problemText(loose)}</div>}
    </Dialog>
  );
}
