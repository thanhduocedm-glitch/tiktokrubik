@echo off
chcp 65001 >nul
title RUBIK SPEEDSOLVE LIVE Studio (Port 3895)
cd /d "%~dp0"

netstat -ano | findstr ":3895 " | findstr "LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3895 " ^| findstr "LISTENING"') do (
        taskkill /F /PID %%a >nul 2>&1
    )
    timeout /t 1 /nobreak >nul
)

powershell -NoProfile -WindowStyle Hidden -Command "Start-Process -FilePath 'node' -ArgumentList '\"%~dp0server.js\"' -WorkingDirectory '%~dp0' -WindowStyle Hidden"
timeout /t 2 /nobreak >nul

where msedge >nul 2>&1
if %errorlevel% equ 0 (
    start "" msedge --app="http://localhost:3895" --start-maximized
    exit /b 0
)
start "" "http://localhost:3895"
exit /b 0
