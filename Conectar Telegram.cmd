@echo off
setlocal
pushd "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 22.9 o superior y vuelve a abrir este asistente.
) else (
  node scripts\telegram-setup.mjs
)
popd
pause
