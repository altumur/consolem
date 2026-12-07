import { QueryClient } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../css/app.css";
import "../../assets/one-psim/bridge.css";
import { App } from "./shell/App";

const root = document.getElementById("root");
if (!root) throw new Error("Нет #root в index.html");
createRoot(root).render(
  <StrictMode>
    <App queryClient={new QueryClient()} lang={new URLSearchParams(location.search).get("lang")} />
  </StrictMode>,
);
