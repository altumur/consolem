#!/bin/sh
# Новая консоль (React) локально: сборка webui/, сервер на 127.0.0.1 и браузер. Нужны Node.js 22 и python3.
# Старая консоль — serve.sh. Остановить — Ctrl+C.
cd "$(dirname "$0")" || exit 1
PAGE=webui/dist/demo/index.html
if command -v pnpm >/dev/null; then PNPM=pnpm; else PNPM="npx --yes pnpm@12"; fi
if command -v node >/dev/null; then
  echo "Собираю новую консоль…"
  (cd webui && $PNPM install --frozen-lockfile --silent && $PNPM exec vite build --mode demo --logLevel error) || exit 1
elif [ ! -f "$PAGE" ]; then
  echo "Нет Node.js: установи версию 22 или новее, https://nodejs.org"
  exit 1
fi
exec python3 tools/serve_local.py "$PAGE"
