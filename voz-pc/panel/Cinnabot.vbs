' Abre el panel de Cinnabot voz sin ventana negra. Con "auto": arranca escondido junto al reloj y lo enciende.
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
aqui = fs.GetParentFolderName(WScript.ScriptFullName)
modo = ""
If WScript.Arguments.Count > 0 Then modo = WScript.Arguments(0)
sh.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & aqui & "\Cinnabot.ps1"" " & modo, 0, False
