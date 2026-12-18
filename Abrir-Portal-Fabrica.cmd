@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale o Node.js e tente novamente.
  pause
  exit /b 1
)
node scripts\start-factory-local.cjs
if errorlevel 1 (
  echo.
  echo O portal nao arrancou. Consulte o erro acima.
)
pause
