@echo off
rem Starts Laravel (8138) and React (8137) in two windows. Close the windows to stop them.
setlocal
cd /d "%~dp0"
call scripts\find-php.bat || (pause & exit /b 1)
start "Laravel API - close to stop" /d "%~dp0backend" "%PHP%" artisan serve --host=127.0.0.1 --port=8138
start "React site - close to stop" /d "%~dp0frontend" cmd /c "npm run dev || pause"
timeout /t 4 /nobreak >nul
start "" http://localhost:8137/
