@echo off
setlocal
chcp 65001 >nul
set "APP_DIR=%~dp0"
set "APP_URL=http://127.0.0.1:18420/"

REM Check if local clinic server is already running
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:18420/api/health' -TimeoutSec 1; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL%==0 goto OPEN_BROWSER

REM Start local PowerShell disk server hidden in background (detached)
start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%APP_DIR%server.ps1" -Port 18420

REM Wait up to 8 seconds for server to become ready
set /a TRIES=0
:WAIT_LOOP
set /a TRIES+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:18420/api/health' -TimeoutSec 1; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL%==0 goto OPEN_BROWSER
if %TRIES% GEQ 16 goto OPEN_BROWSER
timeout /t 1 /nobreak >nul
goto WAIT_LOOP

:OPEN_BROWSER
REM Open cleanly in Edge/Chrome app window if available, otherwise default browser
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL% --window-size=1360,860
    goto DONE
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL% --window-size=1360,860
    goto DONE
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%APP_URL% --window-size=1360,860
    goto DONE
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=%APP_URL% --window-size=1360,860
    goto DONE
)
start "" "%APP_URL%"

:DONE
exit /b 0
