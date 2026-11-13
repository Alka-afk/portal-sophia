' Inicia Cinnabot voz sin ventanas (lo usa el inicio con Windows). Registros en la carpeta logs.
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
dir = fs.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir
If Not fs.FolderExists(dir & "\logs") Then fs.CreateFolder(dir & "\logs")
sh.Run "cmd /c detener.bat silencio", 0, True
sh.Run "cmd /c servicio\.venv\Scripts\python.exe servicio\servicio.py > logs\servicio.log 2>&1", 0, False
sh.Run "cmd /c cd bot && node cinnabot-voz.mjs > ..\logs\bot.log 2>&1", 0, False
