@echo off
setlocal
REM Prompt Optimizer 2.19.0 - dev mode: ui watch build + web dev server.
REM Portable Node 24 is required: root package.json engines = ^^24.22.1, system node is v26.

set "NODE_DIR=E:\tools\node-v24.24.0-win-x64"
set "PROJECT_DIR=E:\workspace\prompt-optimizer"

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

if /i "%~1"=="--check" (
  where node
  node -v
  call pnpm.cmd -v
  echo [OK] node and pnpm resolved from %NODE_DIR%
  echo [OK] Would run: pnpm.cmd dev
  exit /b 0
)

echo [INFO] Starting dev mode (pnpm dev: clean:dist, build:core, build:ui, ui watch + web dev).
echo [INFO] Note: pnpm dev deletes dist first, so the port 5180 preview build stops working.
echo [INFO] Press Ctrl+C to stop.
call pnpm.cmd dev
exit /b %errorlevel%
