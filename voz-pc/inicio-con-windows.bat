@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\Cinnabot voz.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"%~dp0iniciar-oculto.vbs\"'; $s.WorkingDirectory='%~dp0'; $s.Save()"
echo  Listo: Cinnabot voz se va a iniciar solo (sin ventanas) cada vez que prendas el PC.
echo  Para quitarlo: quitar-del-inicio.bat
echo  Para iniciarlo ahora sin ventanas: doble clic en iniciar-oculto.vbs
pause
