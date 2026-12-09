import { createStore, type StoreApi } from "zustand/vanilla";
import { getUnitPlayback } from "../api/gen/contract";
import { ApiError } from "../api/problem";
import { LiveSession, type LiveOptions, type Refusal } from "./live";
import { nextCue, seekCue, type Cue, type Span } from "./spans";
import { isStub, pieceUrl } from "./whep";

export const RATES = [0.25, 0.5, 1, 2, 4, 8, 16];
const RETRY_MS = 5000;
const PIECE_MS = 60_000;

export interface Piece {
  from: number;
  to: number;
  span: Span | undefined;
}
interface PlayerState {
  state: "idle" | "connecting" | "live" | "retry" | "lost" | "refused" | "archive" | "archiveWait";
  refusal: Refusal | null;
  /** Номер повтора подключения */
  attempt: number;
  /** Идёт запись, а не живое */
  archive: boolean;
  piece: Piece | null;
  /** Момент записи; null — «сейчас» */
  head: number | null;
  paused: boolean;
  muted: boolean;
  rate: number;
  /** Шлюз, через который идёт живое */
  gateway: string;
  /** Тестовая картинка стенда */
  stub: boolean;
  /** Живой поток: его показывают и другие кадры вкладки */
  stream: MediaStream | null;
  /** Когда началось живое */
  liveSince: number | null;
}
const START: PlayerState = {
  state: "idle",
  refusal: null,
  attempt: 0,
  archive: false,
  piece: null,
  head: null,
  paused: false,
  muted: false,
  rate: 1,
  gateway: "",
  stub: false,
  stream: null,
  liveSince: null,
};
export type Sound = Pick<PlayerState, "muted">;
export const isPlaying = ({ state }: PlayerState) => state !== "idle" && state !== "refused";

/** Проигрыватель одной камеры: живое и запись в одном элементе video. React только даёт ему элемент. */
export class Player {
  readonly uid: string;
  readonly store = createStore<PlayerState>(() => START);
  readonly #sound: StoreApi<Sound> | undefined;
  #video: HTMLVideoElement | null = null;
  #options: Pick<LiveOptions, "network" | "streamId" | "codecs"> = { codecs: [] };
  #live: LiveSession | null = null;
  #spans: readonly Span[] = [];
  #readAt = 0;
  #chosen: Span | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  // Что играет сейчас: ответ на прежний запрос приходит с прежним знаком и не нужен
  #run = Symbol();
  /** Отдали элемент — живое ждёт до конца задачи: кадр той же камеры на другой вкладке подхватит его, как в старой */
  linger = false;
  #leaving: ReturnType<typeof setTimeout> | undefined;

  /** sound — где помнить выключенный звук */
  constructor(uid: string, sound?: StoreApi<Sound>) {
    this.uid = uid;
    this.#sound = sound;
    if (sound) this.store.setState(sound.getState());
  }

  /** ref элемента video. */
  attach = (video: HTMLVideoElement) => {
    clearTimeout(this.#leaving);
    this.#video = video;
    // Живое уже идёт: новый элемент показывает тот же поток, без нового подключения
    const { stream, archive } = this.#now;
    if (stream && !archive && video.srcObject !== stream) {
      video.srcObject = stream;
      this.#play();
    }
    video.onended = () => {
      const { piece } = this.#now;
      if (piece) this.#continue(piece.to);
    };
    video.ontimeupdate = () => {
      const { piece } = this.#now;
      if (piece) this.#set({ head: piece.from + video.currentTime * 1000 });
    };
    const leave = () => this.#live?.close(true);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      if (!this.linger) {
        this.stop();
        this.#video = null;
        return;
      }
      if (this.#video === video) this.#video = null;
      this.#leaving = setTimeout(() => {
        if (!this.#video) this.stop();
      });
    };
  };
  setSpans(spans: readonly Span[], readAt: number) {
    this.#spans = spans;
    this.#readAt = readAt;
  }
  /** Поток и сеть живого; идёт — подключиться заново. */
  setOptions(options: Pick<LiveOptions, "network" | "streamId" | "codecs">) {
    this.#options = options;
    if (isPlaying(this.#now) && !this.#now.archive) this.watch();
  }

  /** Поток по умолчанию, пока его не выбрали: вкладки «Видео» и «PTZ» смотрят первый поток камеры, как в старой. */
  preferStream(streamId: string, codecs: readonly string[]) {
    if (!this.#options.streamId) this.#options = { ...this.#options, streamId, codecs: [...codecs] };
  }

  /** Живое. */
  watch() {
    const video = this.#video;
    if (!video) return;
    this.#drop();
    this.#set({ state: "connecting", archive: false, head: null, paused: false });
    const k = window.devicePixelRatio;
    const size = { width: Math.round(video.clientWidth * k) || 640, height: Math.round(video.clientHeight * k) || 360 };
    const session = new LiveSession(
      this.uid,
      { ...size, ...this.#options },
      {
        onDoor: (gateway, stub) => this.#set({ gateway, stub }),
        onRetry: (attempt) => this.#set({ state: "retry", attempt }),
        onStream: (stream) => {
          // Элемент мог смениться: вкладку переключили, живое осталось
          const shown = this.#video;
          this.#set({ stream });
          if (!shown || shown.srcObject === stream) return;
          shown.srcObject = stream;
          shown.playbackRate = 1;
          this.#play();
        },
        onConnected: () => {
          clearTimeout(this.#timer);
          this.#set({ state: "live", liveSince: this.#now.liveSince ?? Date.now() });
        },
        onLost: (after) => {
          clearTimeout(this.#timer);
          this.#set({ state: "lost" });
          this.#timer = setTimeout(() => {
            this.watch();
          }, after);
        },
        onRefused: (why) => this.#refuse(why),
      },
    );
    this.#live = session;
    void session.start();
  }
  /** К живому; оно уже идёт — не подключаться заново. */
  goLive() {
    const { archive, paused } = this.#now;
    if (archive || paused || !isPlaying(this.#now)) this.watch();
  }
  /** Шкалу тянут: показать момент, если он в этом же куске записи. */
  scrub(at: number) {
    const { piece } = this.#now;
    const video = this.#video;
    if (piece && video && at >= piece.from && at < piece.to && (at - piece.from) / 1000 < video.duration)
      video.currentTime = (at - piece.from) / 1000;
  }
  stop() {
    this.#drop();
    this.#set({ state: "idle", archive: false, paused: false });
  }
  /** Пауза или дальше; остановлено — с места, где остановились. */
  toggle() {
    const now = this.#now;
    if (!isPlaying(now)) {
      if (now.head === null) this.watch();
      else this.seek(now.head);
      return;
    }
    this.#set({ paused: !now.paused });
    if (now.paused) this.#play();
    else this.#video?.pause();
  }
  /** Момент, который на экране. */
  get moment(): number {
    return this.#now.head ?? Date.now();
  }
  /** Запись с момента; записи нет — следующая, «сейчас» — живое. */
  seek(at: number) {
    const { piece } = this.#now;
    const video = this.#video;
    if (piece && video && at >= piece.from && at < piece.to && (at - piece.from) / 1000 < video.duration) {
      video.currentTime = (at - piece.from) / 1000;
      this.#set({ head: at });
      return;
    }
    const cue = seekCue(this.#spans, at, Date.now(), this.#readAt);
    if (cue === "live") {
      if (this.#now.state !== "live" || this.#now.paused) this.watch();
    } else this.#playArchive(cue);
  }
  /** Кадр вперёд или назад: только запись, на паузе. */
  step(frames: number, fps: number) {
    if (!this.#now.piece) return;
    this.#video?.pause();
    this.#set({ paused: true });
    this.seek(this.moment + (frames * 1000) / fps);
  }
  setRate(rate: number) {
    this.#set({ rate });
    if (this.#video && this.#now.archive) this.#applyRate(this.#video);
  }
  toggleMute() {
    const muted = !this.#now.muted;
    this.#set({ muted });
    this.#sound?.setState({ muted });
    if (this.#video) this.#video.muted = muted;
  }

  get #now() {
    return this.store.getState();
  }
  #set(next: Partial<PlayerState>) {
    this.store.setState(next);
  }
  #refuse(refusal: Refusal) {
    this.#drop();
    this.#set({ state: "refused", refusal, archive: false });
  }
  #drop() {
    this.#run = Symbol();
    clearTimeout(this.#timer);
    this.#live?.close();
    this.#live = null;
    this.#chosen = undefined;
    const video = this.#video;
    if (video) {
      video.onerror = null;
      video.onloadedmetadata = null;
      video.srcObject = null;
      video.removeAttribute("src");
      video.load();
    }
    this.#set({ piece: null, refusal: null, gateway: "", stub: false, stream: null, liveSince: null });
  }
  #play() {
    const video = this.#video;
    if (!video) return;
    video.muted = this.#now.muted;
    if (this.#now.paused) return;
    video.play().catch(() => {
      // Браузер не даёт автозапуск со звуком
      if (video.muted) return;
      video.muted = true;
      this.#set({ muted: true });
      video.play().catch(() => undefined);
    });
  }
  #applyRate(video: HTMLVideoElement) {
    video.defaultPlaybackRate = video.playbackRate = this.#now.rate;
  }

  // ── Запись: куски примерно по минуте, следующий — по окончании ──
  #playArchive({ at, span }: Cue) {
    this.#drop();
    this.#chosen = span;
    this.#set({ state: "connecting", archive: true, head: at });
    void this.#load(at, span, this.#run);
  }
  async #load(at: number, span: Span | undefined, run: symbol, again = false) {
    const onFail = (next: number) => {
      if (again) {
        this.#continue(next);
        return;
      }
      this.#set({ state: "archiveWait" });
      this.#timer = setTimeout(() => void this.#load(at, span, run, true), RETRY_MS);
    };
    try {
      const answer = await getUnitPlayback(this.uid, {
        at: new Date(at).toISOString(),
        ...(span && { spanId: span.spanId }),
      });
      const video = this.#video;
      if (run !== this.#run || !video) return;
      const piece = { from: Date.parse(answer.from), to: Date.parse(answer.to), span };
      video.autoplay = false;
      video.src = pieceUrl(answer.url);
      this.#applyRate(video);
      video.onloadedmetadata = () => {
        if (at > piece.from) video.currentTime = (at - piece.from) / 1000;
      };
      video.onerror = () => {
        video.onerror = null;
        onFail(piece.to);
      };
      this.#set({ state: "archive", piece, stub: isStub(answer.url) });
      this.#play();
    } catch (e) {
      if (run !== this.#run) return;
      if (!(e instanceof ApiError && e.status === 404) || this.#now.piece) onFail(span?.to ?? at + PIECE_MS);
      // Записи после конца шкалы может и не быть
      else if (!span && at > (this.#spans.at(-1)?.to ?? at)) this.watch();
      else this.#refuse({ code: "noRecord" });
    }
  }
  #continue(at: number) {
    const cue = nextCue(this.#spans, at, this.#chosen);
    if (!cue) {
      this.stop();
      return;
    }
    void this.#load(cue.at, cue.span, this.#run);
  }
}
