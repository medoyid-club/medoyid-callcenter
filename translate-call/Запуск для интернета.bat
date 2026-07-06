@echo off
chcp 65001 >nul
title Translate Call — доступ из интернета

cd /d "%~dp0"

if not exist "node_modules" call npm install

echo [*] Сборка production...
call npm run build
if errorlevel 1 pause & exit /b 1

echo.
echo [*] Запуск сервера на порту 3100...
start "Translate Call — сервер" cmd /k npm run start

echo.
echo ============================================
echo  Сервер: http://localhost:3100
echo.
echo  Чтобы дать доступ из интернета, в ДРУГОМ
echo  терминале запустите туннель, например:
echo.
echo    ngrok http 3100
echo.
echo  или cloudflared tunnel run ^<имя-туннеля^>
echo.
echo  Отправьте гостю HTTPS-ссылку + ?room=КОД
echo ============================================
echo.
timeout /t 5 /nobreak >nul
start "" http://localhost:3100
