@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 goto bundled
node.exe tools\serve.mjs --open
goto finish
:bundled
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" (
  "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" tools\serve.mjs --open
  goto finish
)
echo Install Node.js 18 or newer, or serve the dist folder using any static HTTP server.
:finish
if errorlevel 1 pause
