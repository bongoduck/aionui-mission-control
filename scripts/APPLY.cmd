@echo off
echo ============================================================
echo   AionUI Mission Control - 1-Click Install / Upgrade
echo ============================================================
echo.
node "%~dp0..\src\deploy.mjs" apply %*
set "EC=%ERRORLEVEL%"
echo.
if "%EC%"=="0" (
    echo [DONE] Installed cleanly and AionUI restarted.
    timeout /t 3 /nobreak >nul
) else (
    echo [EXIT CODE %EC%] Operation did not complete. See message above.
    pause
)
exit /b %EC%
