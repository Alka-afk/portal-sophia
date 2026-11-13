@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Cinnabot voz
call "%~dp0detener.bat" silencio
if not exist logs mkdir logs
echo  Iniciando el servicio de voz (ventana minimizada)...
start "Cinnabot servicio de voz" /min servicio\.venv\Scripts\python.exe servicio\servicio.py
echo  Iniciando el bot (cierra esta ventana para apagarlo)...
echo.
cd bot
node cinnabot-voz.mjs
echo.
echo  El bot se detuvo.
call "%~dp0detener.bat" silencio
pause
