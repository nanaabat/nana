@echo off
REM Double-click this to open THIS folder in a new Cursor window (more reliable than typing a long path).
setlocal
cd /d "%~dp0"

set "CLI=C:\Program Files\cursor\resources\app\bin\cursor.cmd"
if not exist "%CLI%" set "CLI=%LocalAppData%\Programs\cursor\resources\app\bin\cursor.cmd"
if not exist "%CLI%" (
  echo Cursor CLI not found. In Cursor: Command Palette -^> "Shell Command: Install cursor command"
  pause
  exit /b 1
)

"%CLI%" -n "%CD%"
endlocal
