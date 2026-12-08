import { useEffect, useId, useState } from "react";
import { listUnits } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { toast } from "../../ui/toasts";

const PAUSE = 250;
interface Found {
  uid: string;
  name: string;
}
/** Камеры домена по имени. Страница поиска бывает пустой: спрашиваем, пока не найдётся. */
async function findCameras(q: string, domainId: string): Promise<Found[]> {
  let cursor: string | null = null;
  do {
    const part = { q, implements: "vms.camera/1", domainId, limit: 20, ...(cursor !== null && { cursor }) };
    const { items, nextCursor }: Awaited<ReturnType<typeof listUnits>> = await listUnits(part);
    if (items.length) return items;
    cursor = nextCursor ?? null;
  } while (cursor !== null);
  return [];
}

interface Props {
  label: string;
  domainId: string;
  /** Имя выбранной камеры */
  picked: string;
  onPick: (uid: string) => void;
}
/** Камера сценария: поиск по имени, найденные — под полем. */
export function ScenarioCamera({ label, domainId, picked, onPick }: Props) {
  const t = useT();
  const id = useId();
  const problemText = useProblemText();
  const [q, setQ] = useState<string | null>(null);
  const [found, setFound] = useState<Found[]>([]);
  useEffect(() => {
    if (q === null) return;
    let old = false;
    const timer = setTimeout(() => {
      findCameras(q, domainId)
        .then((list) => {
          if (!old) setFound(list);
        })
        .catch((e: unknown) => {
          if (!old) toast(problemText(e));
        });
    }, PAUSE);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [q, domainId, problemText]);
  const pick = (uid: string) => {
    setQ(null);
    setFound([]);
    onPick(uid);
  };
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        placeholder={picked || t("rules.between.find")}
        value={q ?? ""}
        onChange={(e) => setQ(e.target.value)}
      />
      <div>
        {found.map((c) => (
          <span key={c.uid}>
            <button type="button" className="lk lk-act" onClick={() => pick(c.uid)}>
              {c.name}
            </button>{" "}
          </span>
        ))}
      </div>
    </div>
  );
}
