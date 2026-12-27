@echo off
rem First-time setup. Start MySQL in XAMPP or WampServer before running this. Safe to run again.
setlocal
cd /d "%~dp0"
call scripts\find-php.bat || goto :failed
echo Using %PHP%
if not exist backend\vendor (
  set "COMPOSER_PHAR=%USERPROFILE%\.config\herd\bin\composer.phar"
  call :composer || goto :failed
)
if not exist backend\.env (
  copy backend\.env.example backend\.env >nul
  "%PHP%" backend\artisan key:generate --force || goto :failed
)
echo Creating the tables and loading the data...
"%PHP%" backend\artisan migrate --seed --force || goto :database
pushd frontend
call npm install || (popd & goto :failed)
call npm run build || (popd & goto :failed)
popd
echo.
echo Done. Run start.bat to open the site.
exit /b 0
:composer
if exist "%COMPOSER_PHAR%" ("%PHP%" "%COMPOSER_PHAR%" install -d backend) else (call composer install -d backend)
exit /b
:database
echo.
echo The database did not answer. Start MySQL in XAMPP or WampServer, check DB_ lines in backend\.env, and run this again.
exit /b 1
:failed
echo.
echo Setup stopped. The message above says why.
exit /b 1
