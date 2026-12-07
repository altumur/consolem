import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { apiFiles } from "./tools/vite-api-files.ts";
import { consoleManifest } from "./tools/vite-manifest.ts";
import { protoFiles } from "./tools/vite-proto.ts";

const root = import.meta.dirname;
const repo = path.resolve(root, "..");

// Две сборки: demo — со встроенным сервером (Pages), console — без него, API на сервере консоли (w2c).
// CONSOLEM_PROTO=136 — прототип из protos/136: его файлы вместо общих.
export default defineConfig(({ mode }) => {
  const kind = mode === "console" ? "console" : "demo";
  const proto = process.env["CONSOLEM_PROTO"];
  const protoDir = proto ? path.join(root, "protos", proto) : undefined;
  if (protoDir && !fs.existsSync(protoDir)) throw new Error(`Нет прототипа ${protoDir}`);
  return {
    base: "./",
    publicDir: false,
    plugins: [
      protoDir ? protoFiles(root, protoDir) : undefined,
      react(),
      apiFiles(repo, kind),
      kind === "console" && consoleManifest(),
    ],
    // Стили и значки — общие с нынешней консолью, они лежат выше webui/
    server: { fs: { allow: [repo] } },
    // Пределы браузеров — docs/react-plan.md, раздел 4, «Где работает»
    build: {
      target: ["chrome111", "edge111", "firefox114", "safari16.4"],
      outDir: proto ? `dist/p/${proto}` : `dist/${kind}`,
      emptyOutDir: true,
    },
    test: { include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"] },
  };
});
