@echo off
chcp 65001 >nul
title Translate Call — видеозвонок с переводом

cd /d "%~dp0"

if not exist "node_modules" (
    echo [*] Устанавливаю зависимости...
    call npm install
    if errorlevel 1 pause & exit /b 1
)

if not exist "..\.env.local" (
    echo [!] Не найден файл D:\work\CallCenter\.env.local с GEMINI_API_KEY
    pause
    exit /b 1
)

echo.
echo [*] Запуск сервера + клиента...
echo     Клиент: http://localhost:5180
echo     Сервер: http://localhost:3100
echo.
start "Translate Call — сервер" cmd /k npm run dev:server
timeout /t 2 /nobreak >nul
start "Translate Call — клиент" cmd /k npm run dev:client
timeout /t 4 /nobreak >nul
start "" http://localhost:5180
echo Готово. Для теста откройте вторую вкладку/браузер с тем же кодом комнаты.
timeout /t 3 /nobreak >nul
