import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { useKinds } from "../core/kinds/useKinds";
import { Rail } from "./Rail";

export function App({ queryClient }: { queryClient: QueryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="app">
        <div className="ws one">
          <Rail />
          <main id="main">
            <Connected />
          </main>
        </div>
      </div>
    </QueryClientProvider>
  );
}

// Заглушка этапа 1: видно, что страница читает API
function Connected() {
  const kinds = useKinds();
  if (kinds.isError) return <div role="alert">Сервер не ответил</div>;
  if (!kinds.data) return null;
  return <div role="status">Видов объектов: {kinds.data.items.length}</div>;
}
