@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title Cinnabot - voz natural (Chatterbox)
echo.
echo  ==== Voz natural para Cinnabot (Chatterbox, en tu tarjeta de video) ====
echo  Descarga unos 5 GB (PyTorch y el modelo de voz). Tarda un rato.
echo.
py -3.12 --version >nul 2>nul
if errorlevel 1 (echo  Primero abre instalar.bat. & pause & exit /b 1)

echo  [1/3] Preparando un Python aparte para la voz...
if not exist servicio\.venv-cb\Scripts\python.exe py -3.12 -m venv servicio\.venv-cb
servicio\.venv-cb\Scripts\python.exe -m pip install -q --upgrade pip
echo  [2/3] Instalando PyTorch con CUDA y Chatterbox...
servicio\.venv-cb\Scripts\python.exe -m pip install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124
if errorlevel 1 goto error
servicio\.venv-cb\Scripts\python.exe -m pip install chatterbox-tts==0.1.7
if errorlevel 1 goto error

echo.
echo  [3/3] Probando la voz (descarga el modelo la primera vez)...
servicio\.venv-cb\Scripts\python.exe servicio\chatterbox_srv.py --prueba
if errorlevel 1 goto error
if exist voz-prueba.wav start "" voz-prueba.wav

echo.
echo  Escucha voz-prueba.wav (se abrio solo).
echo  Para que suene con otra voz: graba 10 segundos hablando en espanol, guardalo en esta
echo  carpeta como muestra.wav y pon VOZ_MUESTRA=muestra.wav en el .env.
echo.
choice /c SN /m " Usar la voz natural en Cinnabot ahora"
if errorlevel 2 (
  echo  Ok, sigue con la voz de antes. Para activarla despues: VOZ_MOTOR=chatterbox en el .env
  pause
  exit /b
)
powershell -NoProfile -Command "(Get-Content -Encoding UTF8 .env) -replace '^VOZ_MOTOR=.*','VOZ_MOTOR=chatterbox' | Set-Content -Encoding UTF8 .env"
echo  Listo: VOZ_MOTOR=chatterbox. Reinicia Cinnabot (boton Reiniciar del panel).
echo  Si no te gusta, vuelve a poner VOZ_MOTOR=edge en el .env.
pause
exit /b

:error
echo.
echo  Algo fallo. Mandale una captura de esta ventana a Claude.
pause
exit /b 1
