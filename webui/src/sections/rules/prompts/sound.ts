import { createStore } from "zustand/vanilla";

const KEY = "consolem-prompt-sound";
const read = () => {
  try {
    return localStorage.getItem(KEY) === "off";
  } catch {
    return false;
  }
};
/** Звук эскалаций; выключение переживает перезагрузку. */
export const sound = createStore<{ muted: boolean }>(() => ({ muted: read() }));
sound.subscribe(({ muted }) => {
  try {
    if (muted) localStorage.setItem(KEY, "off");
    else localStorage.removeItem(KEY);
  } catch {
    // Хранилище закрыто: действует до конца вкладки
  }
});

/** Короткий сигнал. Браузер может запретить звук до первого действия человека: тогда тихо. */
export function beep() {
  if (sound.getState().muted) return;
  const audio = new AudioContext();
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.value = 880;
  volume.gain.value = 0.08;
  tone.connect(volume).connect(audio.destination);
  tone.onended = () => void audio.close();
  tone.start();
  tone.stop(audio.currentTime + 0.18);
}
