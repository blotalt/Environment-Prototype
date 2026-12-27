@echo off
rem Finds PHP in the PATH, Laravel Herd, XAMPP or WampServer. Laravel 13 needs PHP 8.3 or newer.
set "PHP="
for %%P in (php.exe) do if not "%%~$PATH:P"=="" call :try "%%~$PATH:P"
for /d %%D in ("%USERPROFILE%\.config\herd\bin\php8*") do call :try "%%D\php.exe"
for %%D in (C D E) do call :try "%%D:\xampp\php\php.exe"
for %%D in (C D E) do for /d %%V in ("%%D:\wamp64\bin\php\php8*") do call :try "%%V\php.exe"
if not defined PHP echo PHP 8.3 or newer was not found. Install Laravel Herd, or a XAMPP or WampServer with PHP 8.3+.& exit /b 1
exit /b 0
:try
if defined PHP exit /b
if not exist "%~1" exit /b
"%~1" -r "exit(PHP_VERSION_ID >= 80300 && extension_loaded('pdo_mysql') ? 0 : 1);" >nul 2>nul && set "PHP=%~1"
exit /b
