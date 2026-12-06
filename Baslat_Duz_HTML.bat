@echo off
chcp 65001 >nul
title IoT Afet Erken Uyari - Duz HTML/JS Surumu

set "PORT=8085"
set "WEB_DIR=%~dp0"

echo ========================================================
echo   Duz HTML / JS Surumu Baslatiliyor (Derleme Gerekmez)
echo   Adres: http://localhost:%PORT%
echo   Not: index.html dosyasina direkt cift tiklasaniz da acilir!
echo ========================================================
echo.

start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:%PORT%"

where python >nul 2>&1
if %errorlevel%==0 (
    python -m http.server %PORT% --directory "%WEB_DIR%"
    goto :eof
)

start "" "%WEB_DIR%index.html"
