import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { useSystem } from "../../core/kinds/SystemProvider";
import { HighlightTab, PrivacyTab, QualityTab, SpecialTab } from "./ExtraTabs";
import { MainTab } from "./MainTab";
import { tabOfField } from "./order";
import { TitlesTab } from "./TitlesTab";
import { useErrorText } from "./useErrorText";
import type { Ordering } from "./useOrder";
import { useTabs } from "./useTabs";
import { useSizeText, useTimeLength } from "./words";

interface Props {
  ordering: Ordering;
}

export function OrderTabs({ ordering }: Props) {
  const t = useT();
  const tabs = useTabs(ordering);
  const { tab, setTab, errors, noName, order } = ordering;
  const bad = new Set(errors.map((e) => tabOfField(e.field)));
  if (noName) bad.add("main");
  const open = tabs.find((x) => x.id === tab && !x.off)?.id ?? "main";
  return (
    <div className="tabs" role="tablist">
      {tabs.map(({ id, title, off, changes }) => (
        <button
          key={id}
          type="button"
          role="tab"
          className={id === open ? "tab on" : "tab"}
          aria-selected={id === open}
          disabled={off}
          title={off ? t("exp.offFor", { x: order.format.toUpperCase() }) : changes.join(" · ") || t("exp.byDefault")}
          onClick={() => {
            setTab(id);
          }}
        >
          {title}
          {bad.has(id) ? (
            <span className="exp-tdot" role="img" aria-label={t("exp.hasError")} />
          ) : (
            id !== "main" && !off && changes.length > 0 && <span className="acc-tabcnt">{changes.length}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function OrderBody({ ordering, onLeave }: Props & { onLeave?: () => void }) {
  const t = useT();
  const tabs = useTabs(ordering);
  const { tab, grant } = ordering;
  const open = tabs.find((x) => x.id === tab && !x.off)?.id ?? "main";
  return (
    <>
      {grant?.allowed === false ? (
        <div className="nt bk-warn">
          <b>{t("exp.denied")}</b> {"—"} {t("exp.deniedWhy")}
        </div>
      ) : (
        grant?.refusal && <div className="nt bk-warn">{grant.refusal}</div>
      )}
      {open === "main" && <MainTab ordering={ordering} onLeave={onLeave} />}
      {open === "quality" && <QualityTab ordering={ordering} />}
      {open === "special" && <SpecialTab ordering={ordering} />}
      {open === "highlight" && <HighlightTab ordering={ordering} />}
      {open === "privacy" && <PrivacyTab ordering={ordering} />}
      {open === "titles" && <TitlesTab ordering={ordering} />}
    </>
  );
}

const OWN_FIELD =
  /^\/(cameras|periods|at|format|password|singleFile|name|quality|special|titles|highlight|privacy|supervisor)/;

/** Итог проверки и кнопки. */
export function OrderFoot({ ordering, onCancel }: Props & { onCancel: () => void }) {
  const t = useT();
  const { can, feature } = useSystem();
  const { order, reference, check, errors, frame, allowed, blocked, create, grant } = ordering;
  const errorText = useErrorText(grant);
  const size = useSizeText();
  const length = useTimeLength();
  const { bytes, sec } = check?.estimate ?? {};
  const general = errors.filter((e) => !OWN_FIELD.test(e.field ?? ""));
  const sum = !order.cameras.length
    ? t("exp.needCamera")
    : errors.length
      ? t("exp.errors", { n: errors.length })
      : !check
        ? can("checkExport") && t("exp.checking")
        : [
            bytes !== undefined && sec !== undefined && t("exp.estimate", { size: size(bytes), time: length(sec) }),
            check.transcode ? t("exp.transcode") : !frame && t("exp.noTranscode"),
          ]
            .filter(Boolean)
            .join(" · ");
  const go = (how: Parameters<typeof create.mutate>[0], label: string, primary = false) => (
    <Button
      small
      primary={primary}
      disabled={blocked}
      busy={create.isPending}
      onClick={() => {
        create.mutate(how);
      }}
    >
      {label}
    </Button>
  );
  const hasPdf = reference.formats.some((f) => f.id === "pdf");
  return (
    <>
      <span className="sub bk-foot-text">{sum}</span>
      {general.length > 0 && <span className="exp-err">{general.map(errorText).join("; ")}</span>}
      <span className="tfoot-gap" />
      <Button small onClick={onCancel}>
        {t("common.cancel")}
      </Button>
      {allowed && frame && order.cameras.length === 1 && hasPdf && go("print", t("exp.print"))}
      {allowed && feature("exportCloud") && reference.destinations.includes("cloud") && go("cloud", t("exp.cloud"))}
      {allowed && go("download", t("rail.export"), true)}
    </>
  );
}
