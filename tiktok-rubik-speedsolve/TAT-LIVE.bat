@echo off
chcp 65001 >nul
title Tat May Chu RUBIK SPEEDSOLVE LIVE (Port 3895)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3895 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)
timeout /t 1 /nobreak >nul
exit /b 0
