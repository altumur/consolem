import type { BridgeContext } from "./bridge/context";
import type { createBridge } from "./bridge/bridge";
import type { DraftSync } from "./draftSync";
import { PROTO, readMessage, type Handlers, type Json, type Owner, type PageMessage, type Post } from "./messages";

const HEIGHT = { min: 80, max: 20_000 };

interface Options {
  win: Pick<Window, "postMessage">;
  from: string;
  owner: Owner;
  readOnly: boolean;
  lang: string;
  theme: () => Json;
  bridge: (post: Post, closed: BridgeContext["closed"]) => ReturnType<typeof createBridge>;
  /** Черновик — только у страницы объекта */
  draft: ((post: Post) => DraftSync) | null;
  to: string;
  onReady: (m: PageMessage) => void;
  onHeight: (px: number) => void;
}

/** Консоль на другом конце рамки: принимает сообщения страницы и отвечает ей. */
export function createHost({ win, from, to, owner, readOnly, lang, theme, onReady, onHeight, ...parts }: Options) {
  let closed = false;
  let ready = false;
  const post: Post = (type, data) => {
    if (!closed) win.postMessage({ proto: PROTO, type, ...data }, to);
  };
  const bridge = parts.bridge(post, () => closed);
  const draft = parts.draft?.(post) ?? null;

  const on: Handlers = {
    ...bridge.on,
    ...draft?.on,
    ready(m) {
      const about = draft ? draft.init() : { section: owner.section };
      if (!about) return;
      // Страница загрузилась ещё раз: прежних подписок у неё больше нет
      bridge.drop();
      ready = true;
      const host = { proto: PROTO, apply: "button", bridge: bridge.info() };
      post("init", { ...about, lang, theme: theme(), readOnly, host });
      onReady(m);
    },
    height({ px }) {
      if (typeof px === "number" && Number.isFinite(px))
        onHeight(Math.round(Math.min(HEIGHT.max, Math.max(HEIGHT.min, px))));
    },
  };

  return {
    draft,
    event: bridge.event,
    receive(e: Pick<MessageEvent, "source" | "origin" | "data">) {
      const m = closed ? null : readMessage(e, win, from);
      if (m && Object.hasOwn(on, m.type) && (ready || m.type === "ready")) on[m.type]?.(m);
    },
    retheme() {
      if (ready) post("theme", { theme: theme() });
    },
    close() {
      closed = true;
      bridge.drop();
    },
  };
}
export type Host = ReturnType<typeof createHost>;
