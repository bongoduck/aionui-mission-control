@echo off
echo ============================================================
echo   AionUI Mission Control - 1-Click Uninstall
echo ============================================================
echo.
node "%~dp0..\src\deploy.mjs" uninstall %*
set "EC=%ERRORLEVEL%"
echo.
if "%EC%"=="0" (
    echo [DONE] Uninstalled cleanly and AionUI restarted.
    timeout /t 3 /nobreak >nul
) else (
    echo [EXIT CODE %EC%] Operation did not complete. See message above.
    pause
)
exit /b %EC%
