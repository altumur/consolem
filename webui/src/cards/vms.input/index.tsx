import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { pointerPath, shown } from "../../core/draft/draft";
import { useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import type { ProfileCard } from "../../core/kinds/card";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitQuery } from "../../core/units/queries";
import { useUnitSchema } from "../../form/useUnitSchema";
import { actionText, catalogOf } from "./bindings";
import { lazyPart } from "../../ui/lazyPart";

const ButtonsTab = lazyPart(async () => (await import("./ButtonsTab")).ButtonsTab);
const ConnTab = lazyPart(async () => (await import("./ConnTab")).ConnTab);

/** Пульт CCTV: подключение к серверу и кнопки. */
function InputCard({ unit, tab }: { unit: Unit; tab: string }) {
  const schema = useUnitSchema(unit);
  if (!schema) return null;
  return (
    <>
      <Top unit={unit} />
      {tab === "btn" ? (
        <ButtonsTab key={unit.uid} unit={unit} schema={schema} />
      ) : (
        <ConnTab unit={unit} schema={schema} />
      )}
    </>
  );
}

/** Где пульт и работает ли он. */
function Top({ unit }: { unit: Unit }) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const go = useNav((s) => s.go);
  const server = useQuery({ ...unitQuery(unit.parentId ?? ""), enabled: unit.parentId !== null }).data;
  // Переключатель сразу меняет состояние, как в старой
  const enabled = useDrafts((s) => shown(unit, s.drafts[unit.uid], ["properties", "enabled"]));
  const [dot, state] =
    enabled === false
      ? (["st-off", "kbd.state.off"] as const)
      : unit.status?.link === "offline"
        ? (["st-nosignal", "kbd.state.lost"] as const)
        : (["st-run", "kbd.state.run"] as const);
  return (
    <div className="kb-id">
      <span>
        {text(kinds.get(unit.kind)?.label)}
        {server && " · "}
        {server && (
          <button
            type="button"
            className="lk"
            onClick={() => go({ app: "hw", node: server.uid, tab: "gen" }, { link: true })}
          >
            {t("kbd.server", { name: server.name })}
          </button>
        )}
      </span>
      <span className="kb-st">
        <span className={`st-dot ${dot}`} aria-hidden />
        {t(state)}
      </span>
    </div>
  );
}

export const inputCard: ProfileCard = {
  for: "vms.input/1",
  tabs: () => [
    { id: "gen", label: "kbd.tab.gen" },
    { id: "btn", label: "kbd.tab.btn" },
  ],
  Card: InputCard,
  planText: ([, property, id], kind, t, text) => {
    const action = catalogOf(kind).find((a) => property === "bindings" && a.id === id);
    return action ? { label: { text: t("kbd.plan.button", { name: text(actionText(action)) }) } } : {};
  },
  // Кнопку убрали — «нет», как в старой
  planWords: { bindings: (v, t) => (typeof v === "string" && v !== "" ? v : t("common.no")) },
  // Отказ сервера по кнопке — словами действий, как в старой: «Действие»: кнопка уже у другого
  planError: (unit, error, { t, text, system }) => {
    const [, property, id] = pointerPath(error.field ?? "");
    const catalog = catalogOf(system.kinds.get(unit.kind));
    const action = catalog.find((a) => property === "bindings" && a.id === id);
    if (!action) return null;
    const { reason, button = "", other = "" } = (error.params ?? {}) as Partial<Record<string, string>>;
    const was = catalog.find((a) => a.id === other);
    const why =
      reason === "unknownButton"
        ? t("kbd.err.unknownButton", { button })
        : reason === "unknownAction"
          ? t("kbd.err.unknownAction")
          : t("kbd.err.taken", { button, action: was ? text(actionText(was)) : other });
    return { field: t("plan.named", { name: text(actionText(action)) }), why };
  },
};
