import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { HtmlTagDescriptor, Plugin } from "vite";

// Файлы api/*.js подключаем как есть, обычными скриптами, в том же порядке, что и нынешняя консоль.
const FILES = {
  demo: [
    "openapi",
    "fixture",
    "contract",
    "rule-engine",
    "kinds",
    "units",
    "profiles",
    "server",
    "client",
    "whep-stub",
  ],
  // В сборке для консоли встроенного сервера и наборов нет
  console: ["client"],
};

// Сервер показа раздела «Обучение»: сборка для консоли грузит его только в учебном режиме (src/core/learn/isolate.ts)
const SHOW = FILES.demo.filter((name) => name !== "client");

// Учебный кусок записи для whep-stub
const PIECE = "assets/stub-piece.mp4";
// Модули не загрузились (сбой, обновление консоли) — сообщение вместо пустой страницы; ждёт window.appReady (src/main.tsx)
const GUARD = "assets/load-guard.js";

export function apiFiles(repo: string, kind: keyof typeof FILES, learn: boolean): Plugin {
  const show = kind === "console" && learn ? SHOW : [];
  const guard = () => fs.readFileSync(path.join(repo, GUARD));
  const read = (name: string) => fs.readFileSync(path.join(repo, "api", `${name}.js`));
  // Тестовые страницы подсистем: встроенный сервер выдаёт их адресом api/plugins/… (api/SETUP-UI.md, правило стенда)
  const pages = kind === "demo" ? ["setup-bridge.js", ...filesIn(path.join(repo, "api"), "plugins")] : [];
  const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 12);
  const version = (name: string) => hash(read(name));
  return {
    name: "consolem-api-files",
    // pnpm dev: /api/server.js — прямо из api/ репозитория
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = /^\/api\/([^?#]+)/.exec(req.url ?? "")?.[1] ?? "";
        if (pages.includes(file)) {
          res.setHeader("Content-Type", TYPES[path.extname(file)] ?? "application/octet-stream");
          res.end(fs.readFileSync(path.join(repo, "api", file)));
          return;
        }
        if (req.url?.startsWith(`/${GUARD}`)) {
          res.setHeader("Content-Type", "text/javascript; charset=utf-8");
          res.end(guard());
          return;
        }
        if (kind === "demo" && req.url === `/${PIECE}`) {
          res.setHeader("Content-Type", "video/mp4");
          res.end(fs.readFileSync(path.join(repo, PIECE)));
          return;
        }
        const name = /^\/api\/([\w-]+)\.js(\?|$)/.exec(req.url ?? "")?.[1];
        if (!name || !FILES[kind].includes(name)) {
          next();
          return;
        }
        res.setHeader("Content-Type", "text/javascript; charset=utf-8");
        res.end(read(name));
      });
    },
    transformIndexHtml: {
      order: "post",
      handler() {
        const tags: HtmlTagDescriptor[] = FILES[kind].map((name) => ({
          tag: "script",
          attrs: { src: `./${jsDir(kind)}/${name}.js?v=${version(name)}` },
          injectTo: "head",
        }));
        tags.unshift({ tag: "script", attrs: { src: `./${GUARD}?v=${hash(guard())}` }, injectTo: "head" });
        if (kind === "console") {
          // Адреса — как у tools/build_webui.py: страница /backend/, API /backend/api/…, вход — на уровень выше
          const demoFiles = show.map((name) => `demo/${name}.js?v=${version(name)}`).join(",");
          const meta = { "consolem-api": "api", "consolem-login": "../", "consolem-demo-files": demoFiles };
          for (const [name, content] of Object.entries(meta)) {
            tags.unshift({ tag: "meta", attrs: { name, content }, injectTo: "head" });
          }
        } else {
          // Модель публичной демо-страницы отвечает через службу (src/assistant/service.ts)
          const service = { name: "consolem-assist-public", content: "https://cammeta-checks.taile99433.ts.net" };
          tags.unshift({ tag: "meta", attrs: service, injectTo: "head" });
        }
        return tags;
      },
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: GUARD, source: guard() });
      for (const name of FILES[kind]) {
        this.emitFile({ type: "asset", fileName: `${jsDir(kind)}/${name}.js`, source: read(name) });
      }
      for (const name of show) this.emitFile({ type: "asset", fileName: `demo/${name}.js`, source: read(name) });
      for (const file of pages) {
        this.emitFile({
          type: "asset",
          fileName: `api/${file}`,
          source: fs.readFileSync(path.join(repo, "api", file)),
        });
      }
      if (kind === "demo")
        this.emitFile({ type: "asset", fileName: PIECE, source: fs.readFileSync(path.join(repo, PIECE)) });
    },
  };
}

// У консоли под api/ отвечает сервер, поэтому свои файлы там не лежат
const jsDir = (kind: keyof typeof FILES) => (kind === "console" ? "assets" : "api");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};
const filesIn = (root: string, dir: string) =>
  fs
    .readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && path.extname(e.name) in TYPES)
    .map((e) => path.relative(root, path.join(e.parentPath, e.name)).replaceAll(path.sep, "/"));
