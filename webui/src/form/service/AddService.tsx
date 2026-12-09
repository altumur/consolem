import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { createAction } from "../../core/api/action";
import { createUnits } from "../../core/api/gen/contract";
import type { ProblemError, Unit, UnitsCreateRequest, UnitsCreateResult } from "../../core/api/gen/contract.schemas";
import { ApiError } from "../../core/api/problem";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { WizWindow } from "../../ui/WizWindow";
import { ParamsForm } from "../ParamsForm";
import { dropService, editService, startService, useServiceDraft, type ServiceDraft } from "./draft";
import { isKeyboard, onePerServer, serverDetectors, useServiceKinds } from "./kinds";

const create = createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body));

interface Props {
  server: Unit;
  kinds: readonly string[];
  onClose: () => void;
}
/** Мастер «Добавить службу»: что добавить, затем сервер и параметры. */
export function AddService(props: Props) {
  const draft = useServiceDraft();
  const { uid } = props.server;
  const start = useEffectEvent(() => startService(uid, props.kinds));
  useEffect(() => start(), [uid]);
  return draft?.from === uid && <Window {...props} draft={draft} />;
}

function Window({ server, kinds, onClose, draft }: Props & { draft: ServiceDraft }) {
  const t = useT();
  const problemText = useProblemText();
  const client = useQueryClient();
  const system = useSystem();
  const go = useNav((s) => s.go);
  const place = useNav((s) => s.place);
  const { label, schemaOf } = useServiceKinds();
  const [errors, setErrors] = useState<readonly ProblemError[]>([]);
  const [busy, setBusy] = useState(false);
  const { kind, step, values } = draft;
  const of = useQuery({ ...unitsQuery({ kind }), enabled: kind !== "" }).data ?? [];
  const taken = new Set(onePerServer(kind) ? of.map((u) => u.parentId) : []);
  const domainId = server.domainId ?? null;
  const servers = (
    useQuery({ ...unitsQuery({ implements: "vms.server/1", ...(domainId && { domainId }) }) }).data ?? [server]
  ).filter((s) => s.properties["allocated"] !== false);
  const free = servers.filter((s) => !taken.has(s.uid));
  const at = (free.find((s) => s.uid === draft.serverId) ?? free[0])?.uid;
  const toServer = kinds.length > 0 && kinds.every((k) => serverDetectors(system).includes(k));
  const keyboard = isKeyboard(kind);
  const byDefault = keyboard
    ? `${label(kind)} ${of.length + 1}`
    : onePerServer(kind)
      ? label(kind)
      : t("svc.newName", { label: label(kind).toLowerCase() });
  const name = draft.name ?? byDefault;

  const cancel = () => {
    dropService();
    onClose();
  };
  const add = async () => {
    if (at === undefined) return;
    const under = system.kinds.get(kind)?.createParents?.includes(server.kind) === true;
    setBusy(true);
    try {
      const { done, failed } = await create({
        items: [
          {
            kind,
            name: name.trim() || byDefault,
            parentId: under ? at : null,
            properties: under ? values : { ...values, serverId: at },
            ...(domainId !== null && { domainId }),
          },
        ],
      });
      const refused = failed[0];
      const unit = done[0]?.units[0];
      if (refused) {
        const list = refused.errors ?? [refused];
        const about = (e: ProblemError) =>
          Object.keys(schemaOf(kind).properties ?? {}).some((n) => e.field?.includes(n));
        setErrors(list);
        if (refused.params?.["reason"] === "onlyOne") {
          void client.invalidateQueries({ queryKey: ["units"] });
          toast(t("svc.takenNow"));
        } else if (!list.every(about)) toast(problemText(refused));
        return;
      }
      void client.invalidateQueries({ queryKey: ["tree"] });
      void client.invalidateQueries({ queryKey: ["units"] });
      if (unit) {
        toast(t(keyboard ? "svc.keyboardAdded" : "card.added", { name: unit.name }));
        // Детектор сервера открывают, не уходя из среза «Детекторы», как в старой
        const keep = toServer
          ? { ...(place.slice && { slice: place.slice }), ...(place.group && { group: place.group }) }
          : {};
        go({ app: "hw", ...keep, node: unit.uid, tab: keyboard ? "btn" : "gen" }, { link: true });
      }
      cancel();
    } catch (e) {
      if (e instanceof ApiError && e.problem?.errors) setErrors(e.problem.errors);
      else toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  const full = step === "where" && servers.length > 0 && !free.length;
  return (
    <WizWindow
      title={t(toServer ? "svc.toServer" : "server.addService")}
      steps={[
        { id: "what", label: t("svc.step.what"), reach: true },
        { id: "where", label: t("svc.step.where"), reach: kind !== "" },
      ]}
      current={step}
      onStep={(id) => editService({ step: id === "where" ? "where" : "what" })}
      className={step === "what" ? "wz-l" : "wz-m"}
      closeLabel={t("det.wz.close")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={cancel}>{t("common.cancel")}</Button>
          <span className="tfoot-gap" />
          <div id="wizFoot">{kind ? label(kind) : t("svc.pick")}</div>
          {step === "where" && <Button onClick={() => editService({ step: "what" })}>{t("add.back")}</Button>}
          <Button
            id="wn"
            primary
            busy={busy}
            disabled={!kind || (step === "where" && at === undefined)}
            title={full ? t("svc.onlyOne") : undefined}
            onClick={() => (step === "what" ? editService({ step: "where" }) : void add())}
          >
            {t(step === "what" ? "add.next" : "svc.add")}
          </Button>
        </>
      }
    >
      {step === "what" ? (
        <What kinds={kinds} kind={kind} />
      ) : (
        <>
          <div className="wsec">{t("svc.where")}</div>
          {servers.length ? (
            <ServerField
              servers={servers}
              taken={taken}
              value={at ?? ""}
              onChange={(serverId) => editService({ serverId })}
            />
          ) : (
            <div className="nt">{t("svc.noServer")}</div>
          )}
          {full && <div className="nt">{t("svc.allTaken")}</div>}
          <div className="wsec">{t("svc.params", { label: label(kind) })}</div>
          <div className="g g-form">
            <NameField value={name} onChange={(v) => editService({ name: v })} />
            {Object.entries(schemaOf(kind).properties ?? {}).map(([field, p]) => (
              <div key={field}>
                <ParamsForm
                  schema={{ ...schemaOf(kind), properties: { [field]: p } }}
                  values={values}
                  errors={errors}
                  domainId={domainId}
                  onChange={(v) => {
                    editService({ values: v });
                    setErrors([]);
                  }}
                />
                {keyboard && field === "port" && <p className="sub">{t("svc.portHint")}</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </WizWindow>
  );
}

function What({ kinds, kind }: { kinds: readonly string[]; kind: string }) {
  const t = useT();
  const { groups, label, about, valuesOf } = useServiceKinds();
  return (
    <>
      <div className="wsec">{t("svc.kindTitle")}</div>
      {groups(kinds).map((g) => (
        <div key={g.id} style={{ marginBlockEnd: 10 }}>
          <b style={{ fontSize: 12, color: "var(--mu)" }}>{g.label}</b>
          <div className="g" style={{ marginBlockStart: 6 }}>
            {g.kinds.map((k) => (
              <button
                key={k}
                type="button"
                className={k === kind ? "chc on" : "chc"}
                aria-pressed={k === kind}
                onClick={() => {
                  if (k !== kind) editService({ kind: k, name: null, values: valuesOf(k) });
                }}
              >
                <b>{label(k)}</b>
                <small>{about(k)}</small>
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

interface ServerFieldProps {
  servers: readonly Unit[];
  /** Где такая служба уже есть */
  taken: ReadonlySet<string | null | undefined>;
  value: string;
  onChange: (uid: string) => void;
}
function ServerField({ servers, taken, value, onChange }: ServerFieldProps) {
  const t = useT();
  const id = useId();
  return (
    <div className="g g-form">
      <div>
        <label htmlFor={id}>{t("add.f.server")}</label>
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {servers.map(({ uid, name, properties: { ip } }) => (
            <option key={uid} value={uid} disabled={taken.has(uid)}>
              {taken.has(uid)
                ? `${name} — ${t("svc.taken")}`
                : `${name} · ${typeof ip === "string" && ip ? ip : t("svc.noIp")}`}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function NameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const t = useT();
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{t("card.name")}</label>
      <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
