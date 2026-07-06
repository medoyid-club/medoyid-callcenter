#!/usr/bin/env bash
# Первичная настройка VPS (один раз). Запуск на сервере под dzianis.
set -euo pipefail

REPO_URL="${1:-}"
INSTALL_DIR="/opt/callcenter"

if [[ -z "$REPO_URL" ]]; then
  echo "Использование: ./bootstrap-vps.sh git@github.com:medoyid-club/medoyid-callcenter.git"
  exit 1
fi

echo "==> Node.js / PM2 / Caddy"
if ! command -v node >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y curl git
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi
if ! command -v caddy >/dev/null 2>&1; then
  sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
  sudo apt-get update -y
  sudo apt-get install -y caddy
fi

echo "==> Клонирование в $INSTALL_DIR"
sudo mkdir -p "$INSTALL_DIR"
sudo chown -R "$(whoami):$(whoami)" "$INSTALL_DIR"
if [[ -d "$INSTALL_DIR/.git" ]]; then
  echo "Репозиторий уже есть, пропускаем clone"
else
  git clone "$REPO_URL" "$INSTALL_DIR"
fi

if [[ ! -f "$INSTALL_DIR/.env.local" ]]; then
  echo ""
  echo "Создайте $INSTALL_DIR/.env.local с GEMINI_API_KEY=..."
  echo "Можно скопировать с Windows: scp .env.local dzianis@173.249.59.114:$INSTALL_DIR/"
fi

echo "==> Caddyfile"
sudo tee /etc/caddy/Caddyfile >/dev/null <<'CADDY'
call.medoyid-club.com {
    reverse_proxy localhost:3100
}

panel.medoyid-club.com {
    root * /opt/callcenter/frontend/dist
    file_server
    try_files {path} /index.html
}
CADDY
sudo systemctl reload caddy

chmod +x "$INSTALL_DIR/deploy/update-vps.sh"
"$INSTALL_DIR/deploy/update-vps.sh"

echo ""
echo "Готово. Проверьте: https://call.medoyid-club.com"
