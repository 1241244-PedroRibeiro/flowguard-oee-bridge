@echo off
setlocal
cd /d "%~dp0"
node scripts\start-factory-local.cjs --stop
if errorlevel 1 echo Nao foi possivel parar a instalacao local.
pause
