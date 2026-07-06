#!/usr/bin/env bash
# Сборка и перезапуск на VPS. Запуск: ./deploy/update-vps.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> translate-call"
cd "$ROOT/translate-call"
npm install
npm run build
if pm2 describe translate-call >/dev/null 2>&1; then
  pm2 restart translate-call
else
  pm2 start server/dist/index.js --name translate-call
fi
pm2 save

echo "==> frontend"
cd "$ROOT/frontend"
npm install
npm run build

if command -v caddy >/dev/null 2>&1; then
  echo "==> caddy reload"
  sudo systemctl reload caddy
fi

curl -sf http://127.0.0.1:3100/api/health
echo " — translate-call OK"
