import { useEffect, useState } from "react";
import { deleteUnitPtz, putUnitPtz } from "../../../core/api/gen/contract";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { toast } from "../../../ui/toasts";
import { createLease, type Move } from "./lease";

const TTL_SEC = 3;

export interface Mover {
  /** Что камера делает сейчас */
  move: Move | null;
  run: (move: Move) => void;
  stop: () => void;
}

/** Поворот камеры: пока держат кнопку, тянут ручку или кадр. */
export function useMove(uid: string): Mover {
  const problemText = useProblemText();
  const [move, setMove] = useState<Move | null>(null);
  const [lease] = useState(() => {
    const made = createLease(
      (next) => {
        putUnitPtz(uid, { ...next, ttlSec: TTL_SEC }).catch((e: unknown) => {
          made.stop();
          setMove(null);
          toast(problemText(e));
        });
      },
      () => {
        // Не дошло — аренда кончится сама
        deleteUnitPtz(uid).catch(() => undefined);
      },
    );
    return made;
  });
  const stop = () => {
    lease.stop();
    setMove(null);
  };
  useEffect(() => {
    const end = () => {
      lease.stop();
      setMove(null);
    };
    window.addEventListener("blur", end);
    document.addEventListener("visibilitychange", end);
    return () => {
      window.removeEventListener("blur", end);
      document.removeEventListener("visibilitychange", end);
      lease.stop();
    };
  }, [lease]);
  return {
    move,
    stop,
    run: (next) => {
      lease.run(next);
      setMove(next);
    },
  };
}
