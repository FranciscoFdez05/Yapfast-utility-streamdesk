@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 call :instalarNode
where node >nul 2>nul
if errorlevel 1 (
	echo Falta Node.js. Instala la version 24 desde https://nodejs.org y repite.
	goto :fin
)

rem La compilacion necesita Node.js 22.12 o superior; con uno anterior falla con un error poco claro.
node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1)"
if errorlevel 1 (
	echo Tu Node.js es demasiado antiguo. Instala la version 24 desde https://nodejs.org y repite.
	goto :fin
)

echo Compilando el plugin, tarda menos de un minuto...
type nul >instalar.log
rem npm ci deja este archivo al terminar; si falta, la instalacion anterior se corto a medias.
if not exist node_modules\.package-lock.json call npm ci >>instalar.log 2>&1
if errorlevel 1 goto :error
call npm run pack >>instalar.log 2>&1
if errorlevel 1 goto :error

node scripts\install.mjs %1
goto :fin

:instalarNode
where winget >nul 2>nul
if errorlevel 1 exit /b
choice /c SN /m "No tienes Node.js. Quieres instalarlo ahora con winget"
if errorlevel 2 exit /b
winget install --id OpenJS.NodeJS.LTS --exact --accept-source-agreements --accept-package-agreements
rem Esta ventana no ve el PATH nuevo hasta abrir otra, asi que se anade a mano.
set "PATH=%ProgramFiles%\nodejs;%PATH%"
exit /b

:error
echo No se ha podido compilar el plugin. Mira el detalle en instalar.log

:fin
echo.
pause
