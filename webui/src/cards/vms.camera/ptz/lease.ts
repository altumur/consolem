/** Движение: скорость по осям, от −1 до 1. */
export interface Move {
  pan?: number;
  tilt?: number;
  zoom?: number;
  focus?: number;
  iris?: number;
}
const RENEW_MS = 1500;
const DRAG_MS = 200;

/** Аренда движения: сервер двигает камеру, пока её продлевают. Связь пропала — камера остановится сама. */
export function createLease(send: (move: Move) => void, release: () => void) {
  let current: { move: Move; sent: number; timer: ReturnType<typeof setInterval> } | null = null;
  const put = () => {
    if (!current) return;
    current.sent = Date.now();
    send(current.move);
  };
  return {
    run(move: Move) {
      if (!current) {
        current = { move, sent: 0, timer: setInterval(put, RENEW_MS) };
        put();
        return;
      }
      // Другая ось — сразу, иначе камера ещё секунду делала бы прежнее
      const other = Object.keys(move).join() !== Object.keys(current.move).join();
      current.move = move;
      if (other || Date.now() - current.sent > DRAG_MS) put();
    },
    stop() {
      if (!current) return;
      clearInterval(current.timer);
      current = null;
      release();
    },
  };
}

/** Ручку или кадр тянут: сдвиг в долях хода → поворот. Круг ограничивает скорость и по диагонали. */
export function pull(dx: number, dy: number, dead: number): { pan: number; tilt: number } {
  const far = Math.max(1, Math.hypot(dx, dy));
  const axis = (v: number) => (Math.abs(v) < dead ? 0 : Number(v.toFixed(2)));
  return { pan: axis(dx / far), tilt: axis(-dy / far) };
}

const ARROWS: Record<string, readonly [x: number, y: number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  Numpad8: [0, 1],
  Numpad2: [0, -1],
  Numpad4: [-1, 0],
  Numpad6: [1, 0],
};
const LENS: Record<string, Move> = {
  "+": { zoom: 1 },
  "=": { zoom: 1 },
  "-": { zoom: -1 },
  Numpad9: { zoom: 1 },
  Numpad3: { zoom: -1 },
  Home: { focus: 1 },
  End: { focus: -1 },
  PageUp: { iris: 1 },
  PageDown: { iris: -1 },
};
/** Скорость зума, фокуса и диафрагмы: медленнее 0,3 объектив не двигается. */
export const lensSpeed = (speed: number) => Math.max(0.3, speed);

/** Клавиша → движение. Цифровой блок — по code: с NumLock key там цифра. */
export function keyMove(code: string, key: string, speed: number): Move | null {
  const arrow = ARROWS[code] ?? ARROWS[key];
  if (arrow) return { pan: arrow[0] * speed, tilt: arrow[1] * speed };
  const lens = LENS[code] ?? LENS[key];
  return lens
    ? Object.fromEntries(Object.entries(lens).map(([k, sign]) => [k, Number(sign) * lensSpeed(speed)]))
    : null;
}
