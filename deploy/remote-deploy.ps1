# Деплой medoyid-callcenter на VPS через git
# Требуется в D:\work\CallCenter\.env.local:
#   SSH_KEY_PASSPHRASE=...
#   GEMINI_API_KEY=...  (зальётся на сервер в .env.local)
#
# Первый раз на VPS: см. deploy/bootstrap-vps.sh

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
$TranslateCall = Join-Path $Root "translate-call"
$Ppk = Join-Path $TranslateCall "france-vps.ppk"
$OpenSshKey = Join-Path $TranslateCall "france-vps-openssh"
$EnvLocal = Join-Path $Root ".env.local"
$Puttygen = "C:\Program Files\PuTTY\puttygen.exe"
$Host_ = "173.249.59.114"
$User = "dzianis"
$RemoteRoot = "/opt/callcenter"

function Get-EnvValue([string]$name) {
  if (-not (Test-Path $EnvLocal)) { throw "Missing $EnvLocal" }
  $raw = Get-Content $EnvLocal -Raw
  if ($raw -match "(?m)^$name=(.+)$") { return $matches[1].Trim() }
  return $null
}

# --- git push (если настроен remote) ---
Push-Location $Root
try {
  if (-not (Test-Path ".git")) {
    Write-Warning "Git не инициализирован. Деплой только через scp (см. -SkipGit)."
  } else {
    $remote = git remote get-url origin 2>$null
    if ($LASTEXITCODE -eq 0) {
      Write-Host "==> git push origin..."
      $branch = git branch --show-current
      if (-not $branch) { $branch = "main" }
      git push -u origin $branch
      if ($LASTEXITCODE -ne 0) { throw "git push failed" }
    } else {
      Write-Warning "Remote origin не настроен — пропускаем push. Настройте: git remote add origin git@github.com:medoyid-club/medoyid-callcenter.git"
    }
  }
} finally {
  Pop-Location
}

# --- SSH ---
$passphrase = Get-EnvValue "SSH_KEY_PASSPHRASE"
if (-not $passphrase) { throw "Add SSH_KEY_PASSPHRASE=... to $EnvLocal" }
if (-not (Test-Path $Ppk)) { throw "Missing key: $Ppk" }

& $Puttygen $Ppk -O private-openssh -o $OpenSshKey -P $passphrase | Out-Null
if ($LASTEXITCODE -ne 0) { throw "puttygen failed — check SSH_KEY_PASSPHRASE" }
icacls $OpenSshKey /inheritance:r | Out-Null
icacls $OpenSshKey /grant:r "$($env:USERNAME):(R)" | Out-Null

function Invoke-Ssh([string]$cmd) {
  ssh -i $OpenSshKey -o BatchMode=yes -o StrictHostKeyChecking=accept-new "${User}@${Host_}" $cmd
}

function Invoke-Scp([string]$local, [string]$remote) {
  scp -i $OpenSshKey -o BatchMode=yes -o StrictHostKeyChecking=accept-new $local "${User}@${Host_}:$remote"
}

Write-Host "==> SSH check..."
Invoke-Ssh "echo OK && whoami"

Write-Host "==> Upload .env.local..."
Invoke-Scp $EnvLocal "$RemoteRoot/.env.local"

$hasGit = Invoke-Ssh "test -d $RemoteRoot/.git && echo yes || echo no"
if ($hasGit -match "yes") {
  Write-Host "==> git pull on server..."
  Invoke-Ssh "cd $RemoteRoot && git pull --ff-only"
} else {
  Write-Warning @"
На сервере ещё нет git-репозитория.
Один раз выполните на VPS (подставьте свой URL):
  curl -sL ...  или  git clone git@github.com:medoyid-club/medoyid-callcenter.git $RemoteRoot
Или: ./deploy/bootstrap-vps.sh git@github.com:medoyid-club/medoyid-callcenter.git
"@
  Write-Host "==> Fallback: upload files via scp..."
  $stage = Join-Path $env:TEMP "medoyid-callcenter-deploy"
  if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
  New-Item -ItemType Directory -Path $stage | Out-Null
  Copy-Item -Path (Join-Path $Root "*") -Destination $stage -Recurse -Exclude node_modules,dist,.git -Force -ErrorAction SilentlyContinue
  foreach ($dir in @("translate-call", "frontend", "deploy")) {
    if (Test-Path (Join-Path $Root $dir)) {
      Copy-Item (Join-Path $Root $dir) $stage -Recurse -Exclude node_modules,dist -Force
    }
  }
  Invoke-Scp "$stage\*" "$RemoteRoot/"
}

Write-Host "==> Build on server..."
Invoke-Ssh "chmod +x $RemoteRoot/deploy/update-vps.sh && $RemoteRoot/deploy/update-vps.sh"

Write-Host "==> Done."
Write-Host "   https://call.medoyid-club.com"
Write-Host "   https://panel.medoyid-club.com"

Remove-Item $OpenSshKey -Force -ErrorAction SilentlyContinue
