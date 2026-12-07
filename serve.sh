#!/bin/sh
# Макет локально, без GitHub Pages: сервер на 127.0.0.1 и браузер со страницей (tools/serve_local.py, нужен python3).
#   ./serve.sh                     index.html
#   ./serve.sh index_43_….html     прототип
# Остановить — Ctrl+C.
cd "$(dirname "$0")" && exec python3 tools/serve_local.py "${1:-index.html}"
