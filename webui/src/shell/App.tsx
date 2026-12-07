import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { I18n, useT } from "../core/i18n/I18n";
import { useKinds } from "../core/kinds/useKinds";
import { Rail } from "./Rail";

export function App({ queryClient, lang }: { queryClient: QueryClient; lang: string | null }) {
  return (
    <QueryClientProvider client={queryClient}>
      <I18n code={lang}>
        <div className="app">
          <div className="ws one">
            <Rail />
            <main id="main">
              <Connected />
            </main>
          </div>
        </div>
      </I18n>
    </QueryClientProvider>
  );
}

// Заглушка этапа 1: видно, что страница читает API
function Connected() {
  const t = useT();
  const kinds = useKinds();
  if (kinds.isError) return <div role="alert">{t("app.noServer")}</div>;
  if (!kinds.data) return null;
  return <div role="status">{t("stage1.kinds", { count: kinds.data.items.length })}</div>;
}
