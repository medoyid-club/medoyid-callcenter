# Настройка git и деплоя (один раз)

Репозиторий: **medoyid-callcenter**  
GitHub: `git@github.com:medoyid-club/medoyid-callcenter.git`

## 1. GitHub — репозиторий

Репозиторий: https://github.com/medoyid-club/medoyid-callcenter

## 2. Windows — первый push

```powershell
cd D:\work\CallCenter

git add .
git status   # убедитесь: нет .env.local, *.ppk

git commit -m "Initial commit: translate-call + VDO panel"

git remote add origin git@github.com:medoyid-club/medoyid-callcenter.git
git push -u origin main
```

Если SSH к GitHub не настроен — используйте HTTPS или [GitHub CLI](https://cli.github.com/):

```powershell
gh auth login
gh repo create medoyid-callcenter --private --source=. --remote=origin --push
```

## 3. VPS — доступ к GitHub (deploy key)

На **своём ПК** (или на VPS):

```bash
ssh-keygen -t ed25519 -C "medoyid-vps-deploy" -f medoyid-vps-deploy -N ""
```

- Публичный ключ `medoyid-vps-deploy.pub` → GitHub → репозиторий → **Settings → Deploy keys → Add** (read-only достаточно)
- Приватный ключ скопировать на VPS:

```powershell
scp medoyid-vps-deploy dzianis@173.249.59.114:~/.ssh/medoyid-callcenter
```

На VPS (`~/.ssh/config`):

```
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/medoyid-callcenter
  IdentitiesOnly yes
```

Проверка: `ssh -T git@github.com`

## 4. VPS — первичная установка

**Если `/opt/callcenter` уже есть со старыми файлами:**

```bash
# бэкап секретов
cp /opt/callcenter/.env.local ~/env.local.bak

# переименовать старую папку
sudo mv /opt/callcenter /opt/callcenter.old

# клонировать
git clone git@github.com:medoyid-club/medoyid-callcenter.git /opt/callcenter
cp ~/env.local.bak /opt/callcenter/.env.local

cd /opt/callcenter
chmod +x deploy/*.sh
./deploy/update-vps.sh
```

**Чистый сервер:**

```bash
./deploy/bootstrap-vps.sh git@github.com:medoyid-club/medoyid-callcenter.git
# затем положить .env.local
```

## 5. Ежедневный цикл

```powershell
# локально
git add .
git commit -m "описание изменений"
git push

# деплой одной командой
cd D:\work\CallCenter\deploy
.\remote-deploy.ps1
```

Или только на сервере: `cd /opt/callcenter && git pull && ./deploy/update-vps.sh`

## Что не попадает в git

- `.env.local` (ключи)
- `france-vps.ppk` (SSH)
- `node_modules/`, `dist/`

Секреты на сервер обновляет `remote-deploy.ps1` (копирует `.env.local` при каждом деплое).
