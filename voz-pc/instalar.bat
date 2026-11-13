@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title Cinnabot voz - instalacion
echo.
echo  ==== Cinnabot en las llamadas: instalacion ====
echo.

set FALTA=
where node >nul 2>nul
if errorlevel 1 (
  echo  Instalando Node.js...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  set FALTA=1
) else (
  node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)"
  if errorlevel 1 (
    echo  Actualizando Node.js...
    winget upgrade -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
    winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
    set FALTA=1
  )
)
py -3.12 --version >nul 2>nul
if errorlevel 1 (
  echo  Instalando Python 3.12...
  winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements
  set FALTA=1
)
if defined FALTA (
  echo.
  echo  Listo lo basico. CIERRA esta ventana y vuelve a abrir instalar.bat para seguir.
  pause
  exit /b
)

echo.
echo  [1/4] Preparando Python (la primera vez descarga ~3 GB, ten paciencia)...
if not exist servicio\.venv\Scripts\python.exe py -3.12 -m venv servicio\.venv
servicio\.venv\Scripts\python.exe -m pip install -q --upgrade pip
servicio\.venv\Scripts\python.exe -m pip install -r servicio\requirements.txt
if errorlevel 1 goto error
nvidia-smi >nul 2>nul
if not errorlevel 1 (
  echo  Tarjeta NVIDIA encontrada: instalando CUDA para Whisper...
  servicio\.venv\Scripts\python.exe -m pip install -r servicio\requirements-gpu.txt
  if errorlevel 1 goto error
)

echo.
echo  [2/4] Preparando el bot de Discord...
pushd bot
call npm install --no-audit --no-fund
if errorlevel 1 (popd & goto error)
popd

echo.
echo  [3/4] Configuracion...
if not exist .env copy .env.ejemplo .env >nul
findstr /r /c:"^VOZ_CLAVE=..........*" .env >nul
if errorlevel 1 (
  for /f %%k in ('powershell -NoProfile -Command "-join ((48..57)+(97..122) | Get-Random -Count 32 | ForEach-Object {[char]$_})"') do set CLAVE=%%k
  powershell -NoProfile -Command "(Get-Content -Encoding UTF8 .env) -replace '^VOZ_CLAVE=.*','VOZ_CLAVE=!CLAVE!' | Set-Content -Encoding UTF8 .env"
)

echo.
echo  [4/4] Descargando los modelos de voz y probando la tarjeta de video...
servicio\.venv\Scripts\python.exe servicio\servicio.py --preparar
if errorlevel 1 goto error

echo.
echo  ===============================================================
echo   Listo. Ahora:
echo    1. En el Bloc de notas que se abre, pega tu DISCORD_BOT_TOKEN y guarda.
echo    2. Copia el valor de VOZ_CLAVE y ponlo en Netlify como variable VOZ_CLAVE.
echo    3. Abre el icono «Cinnabot» del escritorio y toca Encender
echo  ===============================================================
findstr /b "VOZ_CLAVE=" .env
call "%~dp0crear-acceso-directo.bat" >nul <nul
start notepad .env
pause
exit /b

:error
echo.
echo  Algo fallo. Mandale una captura de esta ventana a Claude.
pause
exit /b 1
