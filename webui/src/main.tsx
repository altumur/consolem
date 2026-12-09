import { prepareLearning, type Refusal } from "./core/learn/isolate"; // первым: отделяет учебное хранилище
import { QueryClient } from "@tanstack/react-query";
import { learning } from "./core/learn/mode";
import { embedded, loadPlace, type PlaceProblem } from "./core/place/place";
import { loadServer } from "./core/place/server";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../css/app.css";
import "../../assets/one-psim/bridge.css";
import "./rtl.css";
import { theme } from "./ui/theme";
import { App } from "./shell/App";

// Чтение свежее, пока поток не скажет иного; повторяет только запуск бэкенда (core/api/request.ts).
// Консоль и сервер живут в одной сети без интернета: «нет сети» от браузера запросов не держит
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false, networkMode: "always" },
    mutations: { networkMode: "always" },
  },
});
window.appReady = true; // assets/load-guard.js: модули загрузились
theme.restore();
const root = document.getElementById("root");
if (!root) throw new Error("Нет #root в index.html");
// Сначала настройка места (config.json), затем учебный режим или учебные данные: оба — на встроенном сервере
async function start(): Promise<{ problem: PlaceProblem | null; refusal: Refusal | null }> {
  const problem = await loadPlace();
  if (problem) return { problem, refusal: null };
  if (learning) return { problem: null, refusal: await prepareLearning() };
  if (embedded() && !(await loadServer())) return { problem: { why: "server", detail: "" }, refusal: null };
  return { problem: null, refusal: null };
}
void start().then(({ problem, refusal }) => {
  createRoot(root).render(
    <StrictMode>
      <App queryClient={queryClient} problem={problem} refusal={refusal} />
    </StrictMode>,
  );
});
