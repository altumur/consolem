import { useT } from "../../core/i18n/I18n";
import { EDGE_STATES, type EdgeState } from "./edge";

/** Что репликация делает сейчас. */
export function EdgeChip({ state }: { state: EdgeState | null }) {
  const t = useT();
  const shown = state ?? "off";
  return <span className={`er-st ${EDGE_STATES[shown]}`}>{t(`rec.edge.state.${shown}`)}</span>;
}
