import { useEffect, useEffectEvent, useId, useRef, useState, type CSSProperties } from "react";
import type { SetupUiLink } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useLanguage } from "../core/i18n/language";
import { useProblemText } from "../core/i18n/useProblemText";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { useLive } from "../core/units/Live";
import { openDialogs } from "../ui/Dialog";
import { pageAddress, type Address } from "./address";
import { createAsking, type Question } from "./bridge/asking";
import { createBridge } from "./bridge/bridge";
import type { DraftSync } from "./draftSync";
import { createHost } from "./host";
import type { Owner, PageMessage, Post } from "./messages";
import { PageQuestion } from "./PageQuestion";
import { onTheme, pageTheme } from "./pageTheme";

const READY_MS = 10_000;
const START_HEIGHT = 320;
// Рамка лежит поверх границы места: высота страницы — высота места
const COVER: CSSProperties = {
  position: "absolute",
  insetBlockStart: -1,
  insetInlineStart: -1,
  width: "calc(100% + 2px)",
  height: "calc(100% + 2px)",
  border: 0,
  borderRadius: "var(--one-radius-container)",
};
// Скрытая рамка держит раскладку и высоту: страница не загружается заново
const HIDDEN: CSSProperties = { height: 0, overflow: "hidden", visibility: "hidden" };

interface Props {
  owner: Owner;
  /** Запрос адреса страницы */
  open: () => Promise<SetupUiLink>;
  /** Подсказка происхождения из описания */
  origin: string | undefined;
  hidden?: boolean;
  loading: string;
  /** Черновик страницы объекта */
  draft?: (post: Post, readOnly: boolean) => DraftSync;
  onReady?: (m: PageMessage, readOnly: boolean) => void;
  /** Рамка закрылась */
  onClose?: () => void;
  onFail: (reason: string) => void;
}
/** Рамка своей страницы подсистемы. Живёт, пока смонтирована: перерисовка и смена вкладки её не перезагружают. */
export function Frame({ owner, open, origin, hidden = false, loading, draft, onReady, onClose, onFail }: Props) {
  const t = useT();
  const text = useText();
  const lang = useLanguage();
  const problemText = useProblemText();
  const system = useSystem();
  const live = useLive();
  const watcher = useId();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<{ address: Address; readOnly: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState(START_HEIGHT);
  const [asked, setAsked] = useState<{ question: Question; answer: (yes: boolean) => void } | null>(null);

  const ask = useEffectEvent(() => open());
  const opened = useEffectEvent((link: SetupUiLink) => {
    const address = pageAddress(link, origin, document.baseURI);
    if (typeof address === "string") onFail(t(`page.address.${address}`));
    else setPage({ address, readOnly: link.readOnly === true });
  });
  const refused = useEffectEvent((e: unknown) => {
    onFail(problemText(e));
  });
  useEffect(() => {
    let mounted = true;
    ask().then(
      (link) => {
        if (mounted) opened(link);
      },
      (e: unknown) => {
        if (mounted) refused(e);
      },
    );
    return () => {
      mounted = false;
    };
  }, []);

  // Срок считается с запроса адреса: зависший запрос тоже кончается отказом
  const late = useEffectEvent(() => {
    onFail(t("page.noReady"));
  });
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => {
      late();
    }, READY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [ready]);

  const getSystem = useEffectEvent(() => system);
  const isHidden = useEffectEvent(() => hidden);
  const show = useEffectEvent(
    (question: Question) =>
      new Promise<boolean>((done) => {
        const answer = (yes: boolean) => {
          setAsked(null);
          done(yes);
        };
        setAsked({ question, answer });
      }),
  );
  const follow = useEffectEvent((uid: string, tab: string | undefined) => {
    go({ ...place, app: "hw", node: uid, ...(tab !== undefined && { tab }) }, { link: true });
  });
  const connect = useEffectEvent((win: Window, { address, readOnly }: NonNullable<typeof page>) => {
    const asking = createAsking(
      (q) => show(q),
      () => openDialogs.getState().count > 0,
    );
    const about = { owner, readOnly, t, text, asking, system: () => getSystem(), hidden: () => isHidden() };
    const outside = {
      watch: (ids: string[]) => {
        live.watchMore(watcher, ids);
      },
      go: (uid: string, tab?: string) => follow(uid, tab),
    };
    const host = createHost({
      win,
      from: address.from,
      to: address.to,
      owner,
      readOnly,
      lang,
      theme: pageTheme,
      bridge: (post, closed) => createBridge({ ...about, closed }, { ...outside, post }),
      draft: draft ? (post) => draft(post, readOnly) : null,
      onReady: (m) => {
        setReady(true);
        onReady?.(m, readOnly);
      },
      onHeight: setHeight,
    });
    return { host, asking };
  });
  const disconnect = useEffectEvent(() => onClose?.());
  useEffect(() => {
    const iframe = frame.current;
    if (!page || !iframe?.contentWindow) return;
    const { host, asking } = connect(iframe.contentWindow, page);
    const receive = (e: MessageEvent) => {
      host.receive(e);
    };
    // Человек сам перешёл на страницу: её вопросы снова можно показывать
    const left = () =>
      setTimeout(() => {
        if (document.activeElement === iframe) asking.unmute();
      });
    window.addEventListener("message", receive);
    window.addEventListener("blur", left);
    const stopListening = live.listen(host.event);
    const stopTheme = onTheme(() => {
      host.retheme();
    });
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("blur", left);
      stopListening();
      stopTheme();
      host.close();
      disconnect();
    };
  }, [page, live]);

  return (
    <div style={hidden ? HIDDEN : undefined}>
      <div className="sui-slot" style={{ height, position: "relative" }}>
        {!ready && <span className="sub">{loading}</span>}
        {page && (
          <iframe
            ref={frame}
            title={t("page.frame")}
            sandbox={page.address.sandbox}
            src={page.address.url}
            style={{ ...COVER, ...(!ready && { opacity: 0, pointerEvents: "none" }) }}
          />
        )}
      </div>
      {asked && <PageQuestion owner={owner} question={asked.question} onAnswer={asked.answer} />}
    </div>
  );
}
