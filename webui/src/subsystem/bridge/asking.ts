import { Refusal } from "./refusal";

/** Вопрос, который консоль задаёт человеку от имени страницы. Все строки — текст. */
export interface Question {
  title: string;
  text: string;
  lose?: readonly string[];
  keep?: readonly string[];
  notes?: readonly string[];
  action: string;
  danger?: boolean;
  /** Число, которое надо ввести */
  count?: number;
}
const REFUSALS = 3;
const MUTE_MS = 10_000;

/** Окна рамки: одно за раз, не поверх окна консоли; после трёх отказов подряд — пауза. Счёт один на все окна рамки. */
export function createAsking(
  show: (q: Question) => Promise<boolean>,
  dialogOpen: () => boolean,
  now: () => number = Date.now,
) {
  let open = false;
  let refusals = 0;
  let mutedUntil = 0;
  return {
    async ask(question: Question): Promise<boolean> {
      if (open || dialogOpen()) throw new Refusal("BUSY", { text: "page.no.dialog" });
      if (now() < mutedUntil) throw new Refusal("BUSY", { text: "page.no.muted" });
      open = true;
      const yes = await show(question);
      open = false;
      refusals = yes ? 0 : refusals + 1;
      if (refusals >= REFUSALS) {
        refusals = 0;
        mutedUntil = now() + MUTE_MS;
      }
      return yes;
    },
    /** Человек сам перешёл на страницу. */
    unmute() {
      refusals = 0;
      mutedUntil = 0;
    },
  };
}
export type Asking = ReturnType<typeof createAsking>;
