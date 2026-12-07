import { createStore } from "zustand/vanilla";
import { startUnitTalk } from "../api/gen/contract";
import { gatewayWords, hangUp, postOffer, sessionUrl, type Door } from "./whep";

const RETRY_MS = 1500;
const MAX_OFFERS = 9;
export const TALK_RETRIES = MAX_OFFERS - 1;

export interface TalkState {
  state: "idle" | "connecting" | "retry" | "talking";
  attempt: number;
  /** Чем кончился прошлый разговор */
  ended:
    null | "unsupported" | "noMic" | "over" | "busy" | "badAnswer" | "gaveUp" | { words: string } | { error: unknown };
}

/** Разговор: звук браузера идёт в динамик камеры. */
export class Talk {
  readonly store = createStore<TalkState>(() => ({ state: "idle", attempt: 0, ended: null }));
  #pc: RTCPeerConnection | null = null;
  #mic: MediaStream | null = null;
  #session: { url: string; token: string } | null = null;

  end = (ended: TalkState["ended"] = null) => {
    this.#pc?.close();
    this.#pc = null;
    for (const track of this.#mic?.getTracks() ?? []) track.stop();
    this.#mic = null;
    if (this.#session) void hangUp(this.#session.url, this.#session.token);
    this.#session = null;
    this.store.setState({ state: "idle", ended });
  };

  async start(speaker: string) {
    if (typeof RTCPeerConnection !== "function" || !("mediaDevices" in navigator)) {
      this.end("unsupported");
      return;
    }
    const pc = new RTCPeerConnection();
    this.#pc = pc;
    this.store.setState({ state: "connecting", ended: null });
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
      if (this.#pc !== pc || !mic) {
        for (const track of mic?.getTracks() ?? []) track.stop();
        if (this.#pc === pc) this.end("noMic");
        return;
      }
      this.#mic = mic;
      for (const track of mic.getTracks()) pc.addTrack(track, mic);
      for (const t of pc.getTransceivers()) t.direction = "sendonly";
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") this.end("over");
      };
      await pc.setLocalDescription(await pc.createOffer());
      await this.#negotiate(pc, speaker);
    } catch (error) {
      if (this.#pc === pc) this.end({ error });
    }
  }

  async #negotiate(pc: RTCPeerConnection, speaker: string) {
    let door: Door = await startUnitTalk(speaker);
    for (let offers = 1; ; offers++) {
      if (this.#pc !== pc) return;
      const answer = await postOffer(door, pc.localDescription?.sdp ?? "");
      const session = answer.location && { url: sessionUrl(door.url, answer.location), token: door.token };
      if (this.#pc !== pc) {
        if (session) void hangUp(session.url, session.token);
        return;
      }
      if (answer.status === 201) {
        this.#session = session || null;
        try {
          await pc.setRemoteDescription({ type: "answer", sdp: answer.text });
          this.store.setState({ state: "talking" });
        } catch {
          this.end("badAnswer");
        }
        return;
      }
      if (answer.status === 409) this.end("busy");
      else if (![0, 404, 500, 503].includes(answer.status)) this.end({ words: gatewayWords(answer) });
      else if (offers >= MAX_OFFERS) this.end("gaveUp");
      else {
        if (answer.status === 500) door = await startUnitTalk(speaker);
        this.store.setState({ state: "retry", attempt: offers });
        await new Promise((ok) => setTimeout(ok, RETRY_MS));
        continue;
      }
      return;
    }
  }
}
