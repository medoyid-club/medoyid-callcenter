@echo off
chcp 65001 >nul
title VDO.Ninja - панель режиссёра

cd /d "%~dp0frontend"

if not exist "node_modules" (
    echo.
    echo [*] Первый запуск: устанавливаю зависимости, подождите...
    echo.
    call npm install
    if errorlevel 1 (
        echo.
        echo [!] Не удалось установить зависимости. Проверьте, что установлен Node.js: https://nodejs.org
        echo.
        pause
        exit /b 1
    )
)

echo.
echo [*] Запускаю сервер панели в отдельном окне...
start "VDO.Ninja - сервер (не закрывайте это окно)" cmd /k npm run dev

echo [*] Жду запуска сервера...
timeout /t 4 /nobreak >nul

echo [*] Открываю панель в браузере...
start "" http://localhost:5173

echo.
echo Готово. Панель открыта в браузере.
echo Чтобы остановить — закройте окно "VDO.Ninja - сервер".
echo.
timeout /t 3 /nobreak >nul
exit /b 0
