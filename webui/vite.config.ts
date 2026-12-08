import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { apiFiles } from "./tools/vite-api-files.ts";
import { consoleManifest } from "./tools/vite-manifest.ts";
import { learnCatalog } from "./tools/learn-catalog.ts";
import { protoFiles } from "./tools/vite-proto.ts";

const root = import.meta.dirname;
const repo = path.resolve(root, "..");

// Две сборки: demo — со встроенным сервером (Pages), console — без него, API на сервере консоли (w2c).
// e2e — как demo, но с учебным языком: на ней идут сценарии Playwright.
// Она же — под строгой CSP: строже, чем у консоли VMS (script-src, object-src, base-uri); нарушение валит сценарий.
// CONSOLEM_WITHOUT_LEARN=1 — без раздела «Обучение».
// CONSOLEM_PROTO=136 — прототип из protos/136: его файлы вместо общих.
const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "frame-src http: https:",
  "object-src 'none'",
  "base-uri 'none'",
].join("; ");
const strictCsp: Plugin = {
  name: "consolem-csp",
  transformIndexHtml: (html) =>
    html.replace("<head>", `<head><meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
};

export default defineConfig(({ mode }) => {
  const kind = mode === "console" ? "console" : "demo";
  const proto = process.env["CONSOLEM_PROTO"];
  const protoDir = proto ? path.join(root, "protos", proto) : undefined;
  if (protoDir && !fs.existsSync(protoDir)) throw new Error(`Нет прототипа ${protoDir}`);
  const learn = !process.env["CONSOLEM_WITHOUT_LEARN"];
  const catalog = learnCatalog(learn);
  return {
    base: "./",
    publicDir: false,
    define: {
      __TEST_LANGUAGES__: JSON.stringify(mode === "e2e"),
      __LEARN_CATALOG__: JSON.stringify(catalog),
    },
    plugins: [
      protoDir ? protoFiles(root, protoDir) : undefined,
      react(),
      apiFiles(repo, kind, learn),
      kind === "console" && consoleManifest(catalog),
      mode === "e2e" && strictCsp,
    ],
    // Стили и значки — общие с нынешней консолью, они лежат выше webui/
    server: { fs: { allow: [repo] } },
    // Пределы браузеров — docs/react-plan.md, раздел 4, «Где работает»
    build: {
      target: ["chrome111", "edge111", "firefox114", "safari16.4"],
      outDir: proto ? `dist/p/${proto}` : mode === "e2e" ? "dist/e2e" : `dist/${kind}`,
      emptyOutDir: true,
      // Библиотеки — отдельным файлом: при обновлении консоли браузер берёт его из кэша
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: "react", test: /node_modules\/(react|react-dom|scheduler)\//, priority: 1 },
              { name: "vendor", test: /node_modules\// },
              // Общее для всех экранов — одним файлом, а не сотней мелких
              { name: "core", test: /src\/(core|ui|(form|tree)\/[^/]+$)/ },
            ],
          },
        },
      },
    },
    test: { include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"] },
  };
});
