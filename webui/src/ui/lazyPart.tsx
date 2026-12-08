import { useEffect, useState, type FunctionComponent } from "react";
import { useT } from "../core/i18n/I18n";
import { Button } from "./Button";

// Запуску ничто не мешает
const START_MS = 3000;

/**
 * Часть консоли отдельным файлом сборки. Файл читается заранее, после запуска, поэтому обычно часть открывается сразу.
 * Не React.lazy: он и готовую часть показывает с задержкой до 300 мс.
 */
export function lazyPart<P extends object>(load: () => Promise<FunctionComponent<P>>): FunctionComponent<P> {
  const loaded: { Part?: FunctionComponent<P> } = {};
  const read = async () => (loaded.Part ??= await load());
  // Сбой этого чтения не виден: при открытии часть читается снова
  if ("requestIdleCallback" in globalThis)
    setTimeout(() => requestIdleCallback(() => void read().catch(() => undefined)), START_MS);
  return function LazyPart(props) {
    const [Part, setPart] = useState<FunctionComponent<P> | undefined>(() => loaded.Part);
    useEffect(() => {
      if (!Part)
        read().then(
          (ready) => setPart(() => ready),
          () => setPart(() => PartFailed),
        );
    }, [Part]);
    return Part ? <Part {...props} /> : null;
  };
}

/** Файла нет: связь пропала или консоль обновили. */
function PartFailed() {
  const t = useT();
  return (
    <div className="nt err" role="alert">
      {t("ui.partFailed")}{" "}
      <Button small onClick={() => location.reload()}>
        {t("ui.reload")}
      </Button>
    </div>
  );
}
