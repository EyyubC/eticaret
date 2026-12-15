@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
if not exist "backend\.yerel.json" (
  echo Once Kurulum.cmd dosyasini calistir.
  pause
  exit /b 1
)
echo Magaza aciliyor. Uc pencere acilacak, onlari KAPATMA. Kucultebilirsin.
start "1 Deneme bankasi" /min cmd /k "cd /d "%~dp0backend" && npm.cmd run sim"
start "2 Magaza sunucusu" /min cmd /k "cd /d "%~dp0backend" && npm.cmd start"
start "3 Vitrin" /min cmd /k "cd /d "%~dp0frontend" && set NEXT_TELEMETRY_DISABLED=1 && npm.cmd run dev -- --port 3000"
echo Sunucularin acilmasi bekleniyor (yaklasik 30 saniye)...
timeout /t 30 /nobreak >nul
start "" http://127.0.0.1:3000
echo.
echo Tarayicida http://127.0.0.1:3000 acildi. Sayfa gelmezse 10 saniye bekleyip yenile.
echo Kapatmak icin acilan uc pencereyi kapat.
pause
