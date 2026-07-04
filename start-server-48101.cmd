@echo off
cd /d "%~dp0"

set "PORT=48101"
set "HOST=0.0.0.0"

rem Change PHOTOS_DIR if your photos are stored elsewhere.
rem Default: the photos folder beside this script.
set "PHOTOS_DIR=E:\A_秀人"
set "DATA_DIR=%~dp0data"
set "FFMPEG_PATH=C:\Safe App\ffmpeg\ffmpeg-master-latest-win64-gpl-shared\bin\ffmpeg.exe"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found.
  echo Please install Node.js on the server first.
  pause
  exit /b 1
)

echo Photo gallery site is starting...
echo URL: http://localhost:%PORT%
echo LAN/ZeroTier URL: http://SERVER-IP:%PORT%
echo PORT: %PORT%
echo HOST: %HOST%
echo PHOTOS_DIR: %PHOTOS_DIR%
echo FFMPEG_PATH: %FFMPEG_PATH%
echo.
netsh advfirewall firewall show rule name="Photo Gallery Site TCP 48101" >nul 2>nul
if errorlevel 1 (
  echo [WARN] Firewall rule for TCP %PORT% was not found.
  echo [WARN] If other devices cannot open the website, run fix-network-access-48101.cmd as administrator.
  echo.
)
echo Keep this window open. Closing it stops the website.
node server.js
pause
