@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\Cinnabot voz.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"%~dp0panel\Cinnabot.vbs\" auto'; $s.WorkingDirectory='%~dp0'; $s.IconLocation='%~dp0cinnabot.ico'; $s.Save()"
echo  Listo: Cinnabot voz se va a encender solo cada vez que prendas el PC (icono junto al reloj).
echo  Para quitarlo: quitar-del-inicio.bat (o desmarca la casilla en el panel).
pause
