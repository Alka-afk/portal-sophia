@echo off
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'servicio\\servicio\.py|chatterbox_srv\.py|bot\\cinnabot-voz\.mjs|cinnabot-voz\.mjs' -and $_.CommandLine -notmatch 'powershell' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
if /i not "%~1"=="silencio" (echo  Cinnabot voz detenido. & timeout /t 2 >nul)
