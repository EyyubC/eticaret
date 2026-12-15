@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Magaza kurulumu
echo.
echo === Magaza kurulumu (bir kez yapilir) ===
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup bu dosyayi yeniden calistir.
  pause
  exit /b 1
)
echo [1/3] Sunucu paketleri indiriliyor. Birkac dakika surebilir...
cd /d "%~dp0backend" || goto hata
call npm.cmd ci --no-audit --no-fund || goto hata
copy /y package-lock.json node_modules\.kurulan-kilit >nul
echo.
echo [2/3] Veritabani ve deneme urunleri hazirlaniyor...
call node scripts\kurulum.mjs || goto hata
echo.
echo [3/3] Vitrin paketleri indiriliyor...
cd /d "%~dp0frontend" || goto hata
call npm.cmd ci --no-audit --no-fund || goto hata
copy /y package-lock.json node_modules\.kurulan-kilit >nul
echo.
echo Kurulum tamam. Simdi Magaza.cmd dosyasina cift tikla.
pause
exit /b 0
:hata
echo.
echo Kurulum yarida kaldi. Yukaridaki hata mesajinin fotografini Claude'a gonder.
pause
exit /b 1
