import fs from "node:fs";
import path from "node:path";

// Файлы сайта Pages, которых нет в архиве консоли (docs/react-plan.md, Д1): учебное видео и тестовые страницы подсистем.
// Их кладёт рядом со сборкой только сайт (tools/site.mjs) и сборка сценариев (vite.config.ts, режим e2e).

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".mp4": "video/mp4",
};

/** Учебный кусок записи для whep-stub: он берёт его адресом assets/stub-piece.mp4 от страницы. */
const PIECE = "assets/stub-piece.mp4";

/** Адрес на сайте → файл репозитория. Тестовые страницы встроенный сервер выдаёт адресом api/plugins/… (api/SETUP-UI.md). */
export function siteFiles(repo: string): Record<string, string> {
  const api = path.join(repo, "api");
  const pages = fs
    .readdirSync(path.join(api, "plugins"), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && path.extname(e.name) in TYPES)
    .map((e) => path.relative(api, path.join(e.parentPath, e.name)).replaceAll(path.sep, "/"))
    .sort();
  const out: Record<string, string> = { [PIECE]: path.join(repo, PIECE) };
  for (const name of ["setup-bridge.js", ...pages]) out[`api/${name}`] = path.join(api, name);
  return out;
}

/** pnpm dev: файл сайта по адресу или null. */
export function siteFile(repo: string, name: string): { type: string; data: Buffer } | null {
  const file = siteFiles(repo)[name];
  if (!file) return null;
  return { type: TYPES[path.extname(name)] ?? "application/octet-stream", data: fs.readFileSync(file) };
}

/** Настройка места: что кладёт установка рядом с index.html (webui/INSTALL.md). */
export interface PlaceConfig {
  api?: string;
  login?: string | null;
  demo?: boolean;
  assist?: string;
}

/** Положить файлы сайта и config.json рядом с готовой сборкой. */
export function addSiteFiles(repo: string, dir: string, config: PlaceConfig) {
  for (const [name, file] of Object.entries(siteFiles(repo))) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.copyFileSync(file, path.join(dir, name));
  }
  fs.writeFileSync(path.join(dir, "config.json"), `${JSON.stringify(config, null, 2)}\n`);
}
