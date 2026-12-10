import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { siteFile } from "./site-files.ts";

// Файлы api/*.js подключаем как есть, обычными скриптами, в том же порядке, что и нынешняя консоль.
// Сборка одна (docs/react-plan.md, Д1): страница сразу грузит клиент API и подставной WHEP стенда, а встроенный
// сервер лежит в demo/ и грузится, когда он нужен: учебный режим «Обучения» или demo: true в config.json
// (src/core/place/server.ts). Подставной WHEP отвечает только на адрес stub://: его выдаёт и стенд сценариев, а
// настоящий бэкенд такого адреса не выдаёт; так он лежит и в сборке старой консоли (tools/build_webui.py).
const HEAD = ["client", "whep-stub"];
const SERVER = ["openapi", "fixture", "contract", "rule-engine", "kinds", "units", "profiles", "server"];

// Модули не загрузились (сбой, обновление консоли) — сообщение вместо пустой страницы; ждёт window.appReady (src/main.tsx)
const GUARD = "assets/load-guard.js";

const read = (repo: string, name: string) => fs.readFileSync(path.join(repo, "api", `${name}.js`));
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 12);

/** Файлы встроенного сервера по порядку, адресом от страницы: их список знает код (__DEMO_FILES__). */
export function demoFiles(repo: string): string[] {
  return SERVER.map((name) => `demo/${name}.js?v=${hash(read(repo, name))}`);
}

export function apiFiles(repo: string): Plugin {
  const guard = () => fs.readFileSync(path.join(repo, GUARD));
  return {
    name: "consolem-api-files",
    // pnpm dev: файлы api/ и сайта — прямо из репозитория; config.json — учебные данные, как на Pages
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split(/[?#]/)[0] ?? "";
        const reply = (type: string, data: Buffer | string) => {
          res.setHeader("Content-Type", type);
          res.setHeader("Cache-Control", "no-store");
          res.end(data);
        };
        const name = /^\/(?:assets|demo)\/([\w-]+)\.js$/.exec(url)?.[1];
        const extra = siteFile(repo, url.slice(1));
        if (url === "/config.json") reply("application/json", `${JSON.stringify({ demo: true })}\n`);
        else if (url === `/${GUARD}`) reply("text/javascript; charset=utf-8", guard());
        else if (extra) reply(extra.type, extra.data);
        else if (name && (HEAD.includes(name) || SERVER.includes(name)))
          reply("text/javascript; charset=utf-8", read(repo, name));
        else next();
      });
    },
    transformIndexHtml: {
      order: "post",
      handler: () => [
        { tag: "script", attrs: { src: `./${GUARD}?v=${hash(guard())}` }, injectTo: "head" },
        ...HEAD.map((name) => ({
          tag: "script",
          attrs: { src: `./assets/${name}.js?v=${hash(read(repo, name))}` },
          injectTo: "head" as const,
        })),
      ],
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: GUARD, source: guard() });
      // Под api/ у консоли отвечает сервер, поэтому свои файлы там не лежат
      for (const name of HEAD)
        this.emitFile({ type: "asset", fileName: `assets/${name}.js`, source: read(repo, name) });
      for (const name of SERVER)
        this.emitFile({ type: "asset", fileName: `demo/${name}.js`, source: read(repo, name) });
    },
  };
}
