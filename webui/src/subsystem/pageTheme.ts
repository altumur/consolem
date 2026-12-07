import type { Json } from "./messages";

const TOKENS = [
  "--one-canvas",
  "--one-surface",
  "--one-surface-muted",
  "--one-fg",
  "--one-fg-muted",
  "--one-border",
  "--one-border-strong",
  "--one-accent",
  "--one-accent-on",
  "--one-danger",
  "--one-focus-ring",
  "--one-control-bg",
  "--one-control-hover",
  "--one-radius-control",
];

/** Оформление консоли для страницы. */
export function pageTheme(): Json {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const tokens = TOKENS.map((name) => [name, style.getPropertyValue(name).trim()]).filter(([, value]) => value);
  return { mode: root.dataset["theme"] === "light" ? "light" : "dark", tokens: Object.fromEntries(tokens) as Json };
}

/** Тему сменили. */
export function onTheme(run: () => void): () => void {
  const watcher = new MutationObserver(run);
  watcher.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => {
    watcher.disconnect();
  };
}
