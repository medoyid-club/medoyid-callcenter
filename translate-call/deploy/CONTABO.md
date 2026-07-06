# Деплой Translate Call на Contabo VPS

VPS: **173.249.59.114** (Ubuntu Linux)  
Поддомены:
- **`call.medoyid-club.com`** — Translate Call (видеозвонок + перевод)
- **`panel.medoyid-club.com`** — панель VDO-генератора (`frontend/dist`)

> **`www.medoyid-club.com` не трогаем** — он на Vercel (honey_club).

## 1. DNS (Cloudflare → medoyid-club.com → DNS → Records)

Домен уже на Cloudflare (`margaret.ns.cloudflare.com`, `quinton.ns.cloudflare.com`).

Добавьте **две A-записи** (Proxy status: **DNS only** / серое облако — так Caddy сам получит Let's Encrypt):

| Тип | Имя | Содержимое | Proxy |
|-----|-----|------------|-------|
| A | `call` | `173.249.59.114` | DNS only |
| A | `panel` | `173.249.59.114` | DNS only |

Подождите 5–30 минут распространения DNS. Проверка: `nslookup call.medoyid-club.com` → `173.249.59.114`.

## 2. Подключение к серверу

Пользователь **`dzianis`**, вход по SSH-ключу (PuTTY + `france-vps.ppk`). Подробно: **[SSH.md](./SSH.md)**.

```bash
# С Linux/macOS (если ключ в OpenSSH-формате):
ssh dzianis@173.249.59.114
```

## 3. Установка Node.js 22 + Caddy + PM2

```bash
apt update && apt upgrade -y
apt install -y curl git

# Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs

npm install -g pm2

# Caddy (HTTPS автоматически)
apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt update && apt install -y caddy
```

## 4. Загрузка проекта (git)

**Рекомендуется:** клонировать репозиторий **medoyid-callcenter** (см. корневой README).

```bash
sudo mkdir -p /opt/callcenter
sudo chown -R dzianis:dzianis /opt/callcenter
git clone git@github.com:medoyid-club/medoyid-callcenter.git /opt/callcenter
```

Или одной командой (первичная настройка):

```bash
cd /opt/callcenter
./deploy/bootstrap-vps.sh git@github.com:medoyid-club/medoyid-callcenter.git
```

Создайте `/opt/callcenter/.env.local` (или скопируйте с Windows через WinSCP):

```env
GEMINI_API_KEY=ваш_ключ
TRANSLATE_CALL_PORT=3100
```

## 5. Сборка и запуск translate-call

```bash
cd /opt/callcenter/translate-call
npm install
npm run build
pm2 start server/dist/index.js --name translate-call
pm2 save
pm2 startup
```

Проверка: `curl http://127.0.0.1:3100/api/health`

## 6. Caddy — HTTPS и прокси

Файл `/etc/caddy/Caddyfile`:

```caddy
call.medoyid-club.com {
    reverse_proxy localhost:3100
}

panel.medoyid-club.com {
    root * /opt/callcenter/frontend/dist
    file_server
    try_files {path} /index.html
}
```

```bash
systemctl reload caddy
```

Откройте **https://call.medoyid-club.com** — камера/микрофон заработают (HTTPS).

## 7. Firewall (Contabo → Firewall)

Разрешить входящие:
- **80** (HTTP, редирект Caddy)
- **443** (HTTPS)
- **22** (SSH, только с вашего IP — по желанию)

Порт **3100** наружу открывать **не нужно** — Caddy проксирует локально.

## 8. Ссылка для гостя из другой страны

```
https://call.medoyid-club.com/?room=имя-комнаты
```

## Обновление после правок кода

**Через git (рекомендуется):**

```bash
cd /opt/callcenter
git pull
./deploy/update-vps.sh
```

**С Windows:**

```powershell
cd D:\work\CallCenter\deploy
.\remote-deploy.ps1
```

Скрипт делает `git push` → на сервере `git pull` → сборка → `pm2 restart`.

**Без git (как раньше):** WinSCP → залить файлы → на сервере:

```bash
cd /opt/callcenter
./deploy/update-vps.sh
```

## Заметки

- **Gemini API key** только на сервере в `.env.local`, не в git.
- **WebRTC видео** между странами: обычно работает; при проблемах с картинкой добавьте TURN (coturn).
- **Перевод** идёт через ваш VPS → нужен стабильный канал до Google API.
