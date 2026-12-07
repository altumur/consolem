#!/bin/sh
# Макет локально на macOS: двойной щелчок в Finder. То же, что serve.sh (сервер на 127.0.0.1 и браузер, нужен python3).
# Остановить — Ctrl+C или закрыть окно.
cd "$(dirname "$0")" && exec sh serve.sh "$@"
