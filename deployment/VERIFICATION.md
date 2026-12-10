# Prompt Optimizer 2.19.0 - Local Run Verification

Date: 2026-12-11 (Asia/Shanghai)
Project: E:\workspace\prompt-optimizer (pnpm monorepo, version 2.19.0)
Host: Windows, PowerShell + cmd (no .ps1 execution allowed)

## 1. Runtime requirements

Root package.json declares "engines": { "node": "^24.22.1" }.
The system default node is v26.13.0 (unsupported). All commands below prepend the
portable toolchain first:

    $env:PATH='E:\tools\node-v24.24.0-win-x64;'+$env:PATH

Verified toolchain versions: node v24.24.0, pnpm 10.6.1 (pnpm.cmd only; .ps1 is blocked).

## 2. Build

| # | Command (cwd = E:\workspace\prompt-optimizer) | Exit | Elapsed |
|---|---|---|---|
| 1 | pnpm.cmd -F @prompt-optimizer/core build (prerequisite, already present) | 0 | ~26 s |
| 2 | pnpm.cmd -F @prompt-optimizer/ui build | 0 | 131 s |
| 3 | pnpm.cmd -F @prompt-optimizer/web build | 0 | 17 s |
| 4 | pnpm.cmd -F @prompt-optimizer/web build (after ui rebuild) | 0 | 17 s |

Full logs: E:\workspace\po-build-ui.log, E:\workspace\po-build-web.log, E:\workspace\po-build-web2.log

Tail of ui build (log 2):

    ✓ built in 34.65s
    > @prompt-optimizer/ui@0.0.1 build:types E:\workspace\prompt-optimizer\packages\ui
    > vue-tsc -p tsconfig.build.json

Tail of web build (log 3/4):

    mode      injectManifest
    format:   es
    precache  59 entries (9648.46 KiB)
    files generated
      dist/sw.js

Artifacts: packages/ui/dist (style.css 335 kB + es/cjs bundles), packages/web/dist
(index.html 908 B, assets/ 48 js files, sw.js, manifest.webmanifest, config.js).

## 3. Unit tests

Command:

    pnpm.cmd -F @prompt-optimizer/core exec vitest run tests/unit

Result: Exit 0, 1 run only (limit was 3). Log: E:\workspace\po-test-core.log

    Test Files  136 passed | 2 skipped (138)
         Tests  1365 passed | 20 skipped (1385)
      Duration  44.86s (transform 301.46s, setup 457.13s, import 519.41s, tests 33.16s)

Failures: 0. No failure summaries to report.

## 4. Local run (preview server, still running)

Started detached (production build served by vite preview):

    pnpm.cmd -F @prompt-optimizer/web preview --host 127.0.0.1 --port 5180 --strictPort
    (stdout/stderr -> E:\workspace\po-preview.log)

HTTP evidence (Invoke-WebRequest, final state):

    ROOT      GET http://127.0.0.1:5180/                 -> 200, 908 bytes
    MANIFEST  GET http://127.0.0.1:5180/manifest.webmanifest -> 200, 543 bytes
    ASSET     GET /assets/main-CKz2D95-.js               -> 200, 2214 bytes

First 200 chars of the HTML body:

    <!DOCTYPE html> <html lang="zh"> <head> <meta charset="UTF-8" /> <link rel="icon" type="image/x-icon" href="/favicon.ico" /> <link rel="apple-touch-icon" href="/pwa/apple-touch-icon.png" /> <meta name

Root node and script references present in the served HTML:

    <script src="/config.js"></script>
    <script type="module" crossorigin src="/assets/main-CKz2D95-.js"></script>
    <link rel="manifest" href="/manifest.webmanifest">
    <div id="app"></div>

Process / port:

    Get-NetTCPConnection -LocalPort 5180 -State Listen
    LocalAddress LocalPort State  OwningProcess
    127.0.0.1    5180      Listen 91424

    Get-Process -Id 91424 -> node, working set 85.7 MB, started 2026-12-11 2:00:01

## 5. Double-click launchers (E:\workspace\po-scripts)

start-preview.cmd  - prepends portable Node 24 to PATH, cd to project, builds only when
                     packages/web/dist/index.html or packages/ui/dist/style.css is missing
                     (or when run with the "rebuild" argument), refuses to start when port
                     5180 is already listening, otherwise runs the preview server.
                     "start-preview.cmd --check" prints the resolved toolchain and exits 0.

start-dev.cmd      - same environment setup, runs "pnpm.cmd dev" (clean:dist, build:core,
                     build:ui, then ui watch + web dev server).
                     "start-dev.cmd --check" validates the environment only, exits 0.

Live tests through cmd /c:

    cmd /c E:\workspace\po-scripts\start-preview.cmd   (port already occupied)
    EXIT=1
    [INFO] Existing build found, skipping build. Run: start-preview.cmd rebuild
    [INFO] Port 5180 is already in use - a preview server is probably already running.
    [INFO] Open http://127.0.0.1:5180/ in your browser.
    [INFO] To stop the current one: netstat -ano -> find the PID, then taskkill /PID <pid> /F
    (existing server untouched: / still returned 200 afterwards, PID 91424)

    cmd /c E:\workspace\po-scripts\start-dev.cmd --check
    EXIT=0
    E:\tools\node-v24.24.0-win-x64\node.exe
    v24.24.0
    10.6.1
    [OK] node and pnpm resolved from E:\tools\node-v24.24.0-win-x64
    [OK] Would run: pnpm.cmd dev

Captured stdout: po-scripts\out-preview.txt, po-scripts\out-dev.txt (stderr: err-*.txt).

## 6. Known limitations

1. Node version: system node v26.13.0 does not satisfy engines ^24.22.1; every command
   must run with E:\tools\node-v24.24.0-win-x64 first on PATH. The .cmd launchers do this.
2. PowerShell blocks .ps1; use pnpm.cmd, never pnpm.ps1.
3. First ui build is slow (~131 s) because it runs vite build plus vue-tsc declaration
   build; web build is ~17 s. Budget ~2.5 min for a cold rebuild.
4. Memory/disk: web bundle precaches 59 entries (~9.6 MB); the preview node process uses
   ~86 MB RSS. Peak build memory is driven by vitest (301 s transform / 457 s setup across
   138 files) and the ui type build; keep ~2 GB free RAM.
5. preview serves the static production build only - it is not a proxy for LLM APIs. A
   usable chat session still needs model API keys entered in the UI (config.js is the
   runtime config stub, 152 bytes).
6. pnpm dev (start-dev.cmd) runs clean:dist first, which deletes packages/*/dist; the
   port 5180 preview build stops working until rebuilt. Do not run dev while serving preview.
7. Vite 8 prints "configLoader: 'native'" and "import.meta / path externalized for browser"
   warnings during the build; they are pre-existing upstream warnings and do not affect
   exit codes.
8. Port 5180 must be free for start-preview.cmd; the script fails fast with a hint instead
   of killing the occupant.
9. No upstream source file was modified; only po-scripts\* and E:\workspace\po-*.log
   were created.
