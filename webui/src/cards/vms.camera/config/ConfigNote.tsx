import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { same } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import type { Command } from "./command";
import type { ConfigRow } from "./configRows";

interface Added {
  command: Command;
  rows: readonly Pick<ConfigRow, "unit" | "path" | "to">[];
}
/** Какие команды камер лежат в черновике. */
const added = createStore<Readonly<Record<string, Added>>>(() => ({}));
export const noteCommand = (uid: string, of: Added) => added.setState({ [uid]: of });

/** Под планом: откуда эти строки — из сброса или с камеры. */
export function ConfigNote({ uid }: { uid: string }) {
  const t = useT();
  const of = useStore(added, (s) => s[uid]);
  const drafts = useDrafts((s) => s.drafts);
  const waits = of?.rows.some(({ unit, path, to }) =>
    drafts[unit.uid]?.edits.some((e) => same(e.path, path) && same(e.value, to)),
  );
  if (!of || !waits) return null;
  return <p className="sub">{t(of.command === "defaults" ? "cam.cfg.resetNote" : "cam.cfg.loadNote")}</p>;
}
