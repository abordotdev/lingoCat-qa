' Uruchamia start-lingocat.bat bez migajacego czarnego okna konsoli.
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
shell.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
shell.Run """" & fso.BuildPath(shell.CurrentDirectory, "start-lingocat.bat") & """", 0, False
