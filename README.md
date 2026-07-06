# medoyid-callcenter

Инструменты для онлайн-эфиров и видеозвонков проекта [medoyid-club.com](https://medoyid-club.com).

| Приложение | URL (prod) | Описание |
|------------|------------|----------|
| **translate-call** | https://call.medoyid-club.com | Видеозвонок 1:1 с переводом RU↔EN (Gemini) |
| **frontend** | https://panel.medoyid-club.com | Панель генерации ссылок VDO.Ninja |

## Структура

```
medoyid-callcenter/
├── .env.local          # секреты (локально и на VPS, не в git)
├── translate-call/     # видеозвонок + сервер
├── frontend/           # VDO-панель
└── deploy/             # скрипты деплоя на VPS
```

## Быстрый старт (Windows)

1. Скопируйте `.env.example` → `.env.local`, укажите `GEMINI_API_KEY`
2. **Translate Call:** `translate-call\Запуск.bat` → http://localhost:5180
3. **VDO-панель:** `Запуск панели.bat` → http://localhost:5173

Подробнее: [translate-call/README.md](translate-call/README.md), [frontend/README.md](frontend/README.md).

## Git

```bash
git clone git@github.com:medoyid-club/medoyid-callcenter.git
cd medoyid-callcenter
cp .env.example .env.local
# заполните .env.local
```

## Деплой на VPS

Сервер: `173.249.59.114`, пользователь `dzianis`, путь `/opt/callcenter`.

**С Windows (после настройки git):**

```powershell
cd translate-call\deploy
.\remote-deploy.ps1
```

Скрипт: `git push` → на сервере `git pull` → сборка → `pm2 restart`.

**Вручную на сервере:**

```bash
cd /opt/callcenter
git pull
./deploy/update-vps.sh
```

Первичная настройка VPS: [deploy/GIT-SETUP.md](deploy/GIT-SETUP.md) и [translate-call/deploy/CONTABO.md](translate-call/deploy/CONTABO.md).

## Секреты

| Файл | Где |
|------|-----|
| `GEMINI_API_KEY` | `.env.local` |
| SSH-ключ `france-vps.ppk` | `translate-call/` (не в git) |
| `SSH_KEY_PASSPHRASE` | `.env.local` (для deploy-скрипта) |
