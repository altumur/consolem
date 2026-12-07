import { runKindAction } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { FieldsBody, pick } from "../../form/FieldList";
import type { Entry, FieldSchema } from "../../form/schema";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";

const isRtsp = (vendor: unknown) => typeof vendor === "string" && /^rtsp$/i.test(vendor.trim());
const string = (v: unknown) => (typeof v === "string" ? v : "");

/** Поля подключения под выбранного производителя: у RTSP — адрес потока вместо IP и порта. */
export function useConnectionFields(unit: Unit, schema: FieldSchema): Entry[] {
  const vendor = useDrafts((s) => shown(unit, s.drafts[unit.uid], ["properties", "vendor"]));
  const address = isRtsp(vendor) ? ["rtspUrl"] : ["ip", "port"];
  return pick(schema, ["vendor", "model", ...address, "login", "password", "mac"]);
}

interface Props {
  unit: Unit;
  schema: FieldSchema;
  fields: Entry[];
  editing: boolean;
}
export function Connection({ unit, schema, fields, editing }: Props) {
  const t = useT();
  const { kinds, can } = useSystem();
  const problemText = useProblemText();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const get = (name: string) => shown(unit, draft, ["properties", name]);
  const canProbe =
    can("runKindAction") && !isRtsp(get("vendor")) && kinds.get(unit.kind)?.actions?.some((a) => a.id === "probe");
  const probe = async () => {
    const ip = string(get("ip"));
    const vendor = string(get("vendor"));
    const login = string(get("login"));
    const password = string(get("password"));
    if (!ip || !vendor) {
      toast(t("cam.probe.need"));
      return;
    }
    try {
      const { result } = await runKindAction(unit.kind, "probe", {
        params: { ip, vendor, port: Number(get("port")) || 80, ...(login && { login }), ...(password && { password }) },
      });
      const model = string(result["model"]);
      if (model) editUnit(unit, ["properties", "model"], model);
      toast(t(model ? "cam.probe.done" : "cam.probe.unknown"));
    } catch (e) {
      toast(problemText(e));
    }
  };
  return (
    <>
      <FieldsBody unit={unit} schema={schema} fields={fields} editing={editing} />
      {editing && canProbe && (
        <div className="cs-after">
          <Button small title={t("cam.probe.hint")} onClick={() => void probe()}>
            {t("cam.probe")}
          </Button>
        </div>
      )}
    </>
  );
}
