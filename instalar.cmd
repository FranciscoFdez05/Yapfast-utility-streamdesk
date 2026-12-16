@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
	echo Falta Node.js. Instala la version 24 desde https://nodejs.org y repite.
	goto :fin
)

echo Preparando el plugin, tarda menos de un minuto...
if not exist node_modules call npm ci >instalar.log 2>&1
if errorlevel 1 goto :error
call npm run pack >instalar.log 2>&1
if errorlevel 1 goto :error

node scripts\install.mjs %1
goto :fin

:error
echo No se ha podido preparar el plugin. Mira el detalle en instalar.log

:fin
echo.
pause
