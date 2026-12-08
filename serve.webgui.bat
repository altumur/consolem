@echo off
rem Новая консоль (React) локально: двойной щелчок. Сборка webui (нужен Node.js 22), потом сервер из serve.bat.
rem Старая консоль - serve.bat. Остановить - закрыть окно.
set "MK_SELF=%~dp0serve.bat"
set "MK_ROOT=%~dp0"
set "MK_PAGE=webui/dist/demo/index.html"
where node >nul 2>nul
if errorlevel 1 goto nonode
set "PNPM=pnpm"
where pnpm >nul 2>nul
if errorlevel 1 set "PNPM=npx --yes pnpm@12"
echo Building...
pushd "%~dp0webui"
call %PNPM% install --frozen-lockfile --silent
if errorlevel 1 goto failed
call %PNPM% exec vite build --mode demo --logLevel error
if errorlevel 1 goto failed
popd
:run
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t = [IO.File]::ReadAllText($env:MK_SELF); iex $t.Substring($t.IndexOf('#POWER' + 'SHELL'))"
if errorlevel 1 pause
exit /b

:nonode
if exist "%~dp0webui\dist\demo\index.html" goto run
echo Node.js 22 or newer is required: https://nodejs.org
pause
exit /b 1

:failed
popd
echo Build failed.
pause
exit /b 1
