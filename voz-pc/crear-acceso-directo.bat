@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Cinnabot.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"%~dp0panel\Cinnabot.vbs\"'; $s.WorkingDirectory='%~dp0'; $s.IconLocation='%~dp0cinnabot.ico'; $s.Save()"
echo  Listo: en el escritorio quedo el icono «Cinnabot». Abrelo para encender o apagar a Cinnabot.
pause
