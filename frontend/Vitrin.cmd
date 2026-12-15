@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "node_modules\.bin\next.cmd" (
  echo Once bu klasorde npm.cmd ci komutunu calistirin.
  pause
  exit /b 1
)
set NEXT_TELEMETRY_DISABLED=1
echo Vitrin hazir oldugunda http://127.0.0.1:3000 adresini acin.
echo Durdurmak icin Ctrl+C tuslarina basin.
call npm.cmd run dev -- --port 3000
if errorlevel 1 pause
