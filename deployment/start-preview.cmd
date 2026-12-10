@echo off
setlocal
REM Prompt Optimizer 2.19.0 - build if needed, then serve the production preview on port 5180.
REM Portable Node 24 is required: root package.json engines = ^^24.22.1, system node is v26.

set "NODE_DIR=E:\tools\node-v24.24.0-win-x64"
set "PROJECT_DIR=E:\workspace\prompt-optimizer"
set "PORT=5180"

if not exist "%NODE_DIR%\node.exe" (
  echo [ERROR] Portable Node 24 not found at %NODE_DIR%
  exit /b 1
)
set "PATH=%NODE_DIR%;%PATH%"

cd /d "%PROJECT_DIR%"
if errorlevel 1 (
  echo [ERROR] Cannot change directory to %PROJECT_DIR%
  exit /b 1
)

if /i "%~1"=="--check" goto :check

set "NEED_BUILD="
if not exist "%PROJECT_DIR%\packages\ui\dist\style.css" set "NEED_BUILD=1"
if not exist "%PROJECT_DIR%\packages\web\dist\index.html" set "NEED_BUILD=1"
if /i "%~1"=="rebuild" set "NEED_BUILD=1"

if defined NEED_BUILD (
  echo [INFO] Build output missing or rebuild requested. Building core, ui, web ...
  call pnpm.cmd -F @prompt-optimizer/core build
  if errorlevel 1 (
    echo [ERROR] core build failed
    exit /b 1
  )
  call pnpm.cmd -F @prompt-optimizer/ui build
  if errorlevel 1 (
    echo [ERROR] ui build failed
    exit /b 1
  )
  call pnpm.cmd -F @prompt-optimizer/web build
  if errorlevel 1 (
    echo [ERROR] web build failed
    exit /b 1
  )
) else (
  echo [INFO] Existing build found, skipping build. Run: start-preview.cmd rebuild
)

netstat -ano | findstr /C:":%PORT% " | findstr /C:"LISTENING" >nul 2>&1
if not errorlevel 1 (
  echo [INFO] Port %PORT% is already in use - a preview server is probably already running.
  echo [INFO] Open http://127.0.0.1:%PORT%/ in your browser.
  echo [INFO] To stop the current one: netstat -ano -^> find the PID, then taskkill /PID ^<pid^> /F
  exit /b 1
)

echo [INFO] Serving production build at http://127.0.0.1:%PORT%/
echo [INFO] Press Ctrl+C to stop.
call pnpm.cmd -F @prompt-optimizer/web preview --host 127.0.0.1 --port %PORT% --strictPort
exit /b %errorlevel%

:check
where node
node -v
call pnpm.cmd -v
echo [OK] node and pnpm resolved from %NODE_DIR%
echo [OK] Would run: pnpm.cmd -F @prompt-optimizer/web preview --host 127.0.0.1 --port %PORT% --strictPort
exit /b 0
