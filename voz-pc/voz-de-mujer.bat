@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Cinnabot - elegir voz
echo.
echo  Elige la voz de mujer que Chatterbox va a imitar:
echo    1. Catalina (Chile)
echo    2. Salome (Colombia)
echo    3. Dalia (Mexico)
echo    4. Elena (Argentina)
echo    5. Usar mi propia grabacion (muestra.wav en esta carpeta)
choice /c 12345 /n /m " Numero: "
set V=es-CL-CatalinaNeural
if errorlevel 2 set V=es-CO-SalomeNeural
if errorlevel 3 set V=es-MX-DaliaNeural
if errorlevel 4 set V=es-AR-ElenaNeural
if errorlevel 5 goto propia
servicio\.venv\Scripts\python.exe servicio\crear_muestra.py %V%
if errorlevel 1 goto error
goto prueba

:propia
if not exist muestra.wav (echo  No encontre muestra.wav en esta carpeta. & pause & exit /b 1)
powershell -NoProfile -Command "$t=Get-Content -Encoding UTF8 .env; if ($t -match '^VOZ_MUESTRA=') { $t=$t -replace '^VOZ_MUESTRA=.*','VOZ_MUESTRA=muestra.wav' } else { $t+= 'VOZ_MUESTRA=muestra.wav' }; $t | Set-Content -Encoding UTF8 .env"

:prueba
echo.
echo  Generando la prueba con la voz nueva...
servicio\.venv-cb\Scripts\python.exe servicio\chatterbox_srv.py --prueba
if errorlevel 1 goto error
start "" voz-prueba.wav
echo.
echo  Escucha voz-prueba.wav. Si te gusta, toca Reiniciar en el panel de Cinnabot.
echo  Si no, vuelve a abrir este archivo y prueba otra.
pause
exit /b

:error
echo  Algo fallo. Mandale una captura a Claude.
pause
exit /b 1
