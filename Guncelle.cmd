@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Magaza guncelleme
echo.
echo === Magaza guncelleme ===
echo Ayarlarin, sifren ve deneme siparislerin korunur.
echo.

rem Acik magaza pencereleri dosyalari kilitler.
netstat -an | findstr /c:"127.0.0.1:9000" | findstr /c:"LISTENING" >nul
if not errorlevel 1 goto acik
netstat -an | findstr /c:"127.0.0.1:3000" | findstr /c:"LISTENING" >nul
if not errorlevel 1 goto acik

if not exist "backend\.env" (
  echo Once Kurulum.cmd dosyasini calistir.
  pause
  exit /b 1
)

rem 1) Git: yoksa Windows'un kendi paket yoneticisiyle kurulur.
where git >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\Git\cmd\git.exe" set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
where git >nul 2>nul
if not errorlevel 1 goto gitvar
echo [1/4] Guncelleme araci (Git) kuruluyor. Bir kez yapilir...
where winget >nul 2>nul
if errorlevel 1 goto gityok
winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
where git >nul 2>nul
if errorlevel 1 goto gityok
:gitvar

rem 2) Son hali GitHub'dan al. Ilk seferde tarayicida GitHub girisi istenebilir.
echo [2/4] Son surum GitHub'dan aliniyor...
if not exist ".git" (
  git init -q -b main || goto hata
  git remote add origin https://github.com/EyyubC/eticaret.git || goto hata
)
git -c credential.helper=manager fetch origin main || goto hata
rem Yalniz depodaki dosyalar yenilenir. .env, .yerel.json, node_modules ve veritabani dokunulmaz.
git checkout -q -f -B main origin/main || goto hata
echo Guncel surum:
git log -1 --format="  %%h  %%cd  %%s" --date=format:"%%d.%%m.%%Y %%H:%%M"

rem 3) Paketler yalniz degistiyse yeniden indirilir.
echo [3/4] Paketler kontrol ediliyor...
cd /d "%~dp0backend" || goto hata
fc /b package-lock.json node_modules\.kurulan-kilit >nul 2>nul
if errorlevel 1 (
  call npm.cmd ci --no-audit --no-fund || goto hata
  copy /y package-lock.json node_modules\.kurulan-kilit >nul
)
cd /d "%~dp0frontend" || goto hata
fc /b package-lock.json node_modules\.kurulan-kilit >nul 2>nul
if errorlevel 1 (
  call npm.cmd ci --no-audit --no-fund || goto hata
  copy /y package-lock.json node_modules\.kurulan-kilit >nul
)

rem 4) Veritabani tablolarini yeni surume getir. Veriler silinmez.
echo [4/4] Veritabani guncelleniyor...
cd /d "%~dp0backend" || goto hata
call npx.cmd medusa db:migrate || goto hata
rem Yeni urunler ve stok ayarlari (1000 adet). Tekrar calistirmak zararsizdir.
call npm.cmd run veri-guncelle || goto hata

echo.
echo Guncelleme tamam. Simdi Magaza.cmd dosyasina cift tikla.
pause
exit /b 0

:acik
echo Magaza su an acik. Once Magaza.cmd ile acilan uc pencereyi kapat, sonra bu dosyayi yeniden calistir.
pause
exit /b 1
:gityok
echo Git kurulamadi. https://git-scm.com/download/win adresinden kurup bu dosyayi yeniden calistir.
pause
exit /b 1
:hata
echo.
echo Guncelleme yarida kaldi. Yukaridaki mesajin fotografini Claude'a gonder.
pause
exit /b 1
