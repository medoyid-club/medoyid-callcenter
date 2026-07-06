# SSH и доступ к серверам (Translate Call)

Инструкция по подключению с **Windows** к серверам, которые используются для проекта **translate-call** и инфраструктуры `medoyid-club.com`.

---

## Два сервера — зачем какой

| Сервер | Назначение для translate-call | Как подключаться |
|--------|------------------------------|------------------|
| **VPS Contabo** `173.249.59.114` | **Продакшен:** `call.medoyid-club.com`, деплой, PM2, Caddy | PuTTY + SSH-ключ |
| **Домашний** `denis-server` | Резерв / разработка / старые боты (не прод translate-call) | Cloudflare Tunnel или локальная сеть |

> На VPS вход только под **`dzianis`** по ключу. **`root` по SSH отключён.**

---

## Часть 1. VPS (продакшен translate-call)

### Что нужно на Windows

- [PuTTY](https://www.putty.org/) (или WinSCP для файлов)
- Файл ключа: `translate-call/france-vps.ppk` (или копия в `D:\work\API\`)
- Парольная фраза от ключа — помните сами, её нельзя восстановить

### PuTTY — сохранённая сессия

1. **Host Name:** `173.249.59.114`
2. **Port:** `22`
3. **Connection → SSH → Auth → Credentials** → **Private key file:** `france-vps.ppk`
4. **Connection → Data → Auto-login username:** `dzianis`
5. **Session → Saved Sessions:** `France VPS (translate-call)` → **Save**
6. **Open** → введите парольную фразу от `.ppk`

### WinSCP — загрузка файлов на VPS

| Поле | Значение |
|------|----------|
| File protocol | SFTP |
| Host | `173.249.59.114` |
| Port | `22` |
| User | `dzianis` |
| Private key | `france-vps.ppk` |

Типичный путь проекта на сервере (после деплоя по [CONTABO.md](./CONTABO.md)):

```
/opt/callcenter/translate-call/
```

### Первый вход — проверка

```bash
whoami          # dzianis
uname -r        # ядро Ubuntu
curl -s ifconfig.me && echo
```

### Типовые команды на VPS

```bash
cd /opt/callcenter
git pull
./deploy/update-vps.sh
pm2 logs translate-call --lines 50
curl -s http://127.0.0.1:3100/api/health
```

Проверка сайта снаружи: https://call.medoyid-club.com

### Деплой с Windows

```powershell
cd D:\work\CallCenter\deploy
.\remote-deploy.ps1
```

Старый путь `translate-call\deploy\remote-deploy.ps1` тоже работает (перенаправляет в корень).

### Деплой без git (запасной вариант)

Через WinSCP скопируйте проект в `/opt/callcenter/`, затем:

```bash
cd /opt/callcenter
./deploy/update-vps.sh
```

---

## Часть 2. Домашний сервер (denis-server) — Cloudflare SSH

Удалённый доступ **без проброса порта 22** на роутере: туннель **Cloudflare** на `ssh.medoyid-club.com`.

> **Важно:** в PuTTY **нельзя** подключаться напрямую к `ssh.medoyid-club.com:22`. Нужен **cloudflared** на Windows.

### Что нужно

- [cloudflared для Windows](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) (у вас: `cloudflared version 2025.8.0`)
- PuTTY

### Подключение (каждый раз)

**Шаг 1.** PowerShell — оставьте окно открытым:

```powershell
cloudflared access tcp --hostname ssh.medoyid-club.com --url 127.0.0.1:2222
```

Дождитесь строки:

```
INF Start Websocket listener host=127.0.0.1:2222
```

**Шаг 2.** PuTTY:

| Поле | Значение |
|------|----------|
| Host | `127.0.0.1` |
| Port | `2222` |
| User | `dzianis` |
| Пароль | пароль пользователя `dzianis` на denis-server |

Сохраните сессию как `denis-server (CF tunnel)`.

### Удобство — bat-файл на рабочем столе

`start-denis-ssh-tunnel.bat`:

```bat
@echo off
start "Cloudflare SSH" cloudflared access tcp --hostname ssh.medoyid-club.com --url 127.0.0.1:2222
echo Туннель запущен. Подключайтесь PuTTY к 127.0.0.1:2222
pause
```

### Локальная сеть (дома, без cloudflared)

Если ПК в той же Wi‑Fi, что и сервер:

- **Host:** `192.168.2.88`
- **Port:** `22`
- **User:** `dzianis`

### Проверка туннеля на сервере

```bash
sudo systemctl status cloudflared --no-pager
```

Должно быть `active (running)`. После перезагрузки denis-server туннель поднимается сам (`enabled`).

---

## Часть 3. Сравнение способов

| Способ | Когда использовать |
|--------|-------------------|
| VPS `173.249.59.114` + ключ | Деплой и админ **translate-call**, боты на VPS |
| CF tunnel → `127.0.0.1:2222` | Удалённый доступ к **домашнему** серверу |
| `192.168.2.88` | Дома, быстрый доступ к denis-server |
| Прямой IP дома `178.125.70.249:22` | Только если на роутере проброшен порт 22 (сейчас не обязателен) |

---

## Часть 4. Безопасность

- **Не передавайте** файл `france-vps.ppk` и парольную фразу от ключа.
- **Не включайте** на denis-server полный Cloudflare WARP (`warp-cli mode warp`) — ломает SSH снаружи. Для Gemini используйте **VPS**.
- На VPS: firewall UFW, fail2ban, SSH только по ключу — уже настроено.

---

## Часть 5. Если не подключается

### VPS (173.249.59.114)

| Симптом | Решение |
|---------|---------|
| `Access denied` | Проверьте `.ppk` и парольную фразу; пользователь `dzianis` |
| `Connection refused` | Сервер выключен или UFW; с другого интернета проверьте ping |
| Ключ не принимается | В PuTTY: Connection → SSH → Auth → указан правильный `.ppk` |

### Cloudflare SSH (denis-server)

| Симптом | Решение |
|---------|---------|
| PuTTY на `ssh.medoyid-club.com` зависает | Используйте **только** `127.0.0.1:2222` + cloudflared |
| `cloudflared` не стартует | `cloudflared --version`; переустановите с сайта Cloudflare |
| Туннель не работает | На сервере: `sudo systemctl restart cloudflared` |
| Ошибка 1033 в браузере | `cloudflared` на denis-server не запущен |

### Проверка DNS

```powershell
nslookup call.medoyid-club.com
nslookup ssh.medoyid-club.com
```

---

## Связанные документы

- [CONTABO.md](./CONTABO.md) — деплой translate-call на VPS
- [../README.md](../README.md) — локальный запуск и доступ из интернета
