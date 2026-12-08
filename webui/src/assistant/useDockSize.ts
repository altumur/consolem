import { useEffect } from "react";
import { useAssist } from "./store";

/** Ширина панели и место под неё у нижних плашек и мастеров: css/app.css, --asst-w и body.asst-open. */
export function useDockSize() {
  const width = useAssist((s) => s.width);
  useEffect(() => {
    document.body.classList.add("asst-open");
    return () => document.body.classList.remove("asst-open");
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--asst-w", `${width}px`);
  }, [width]);
}
