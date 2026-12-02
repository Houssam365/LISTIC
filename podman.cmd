@echo off
setlocal
set "COMPOSE_FILE=%~dp0docker-compose.yml"
set "CMD=%~1"
if "%CMD%"=="" set "CMD=up"

rem Pick the first available compose tool
set "COMPOSE="
docker compose version >nul 2>&1 && set "COMPOSE=docker compose"
if not defined COMPOSE (podman-compose --version >nul 2>&1 && set "COMPOSE=podman-compose")
if not defined COMPOSE (docker-compose --version >nul 2>&1 && set "COMPOSE=docker-compose")
rem pip's Scripts folder is often not on PATH, so fall back to the module
if not defined COMPOSE (python -m podman_compose --version >nul 2>&1 && set "COMPOSE=python -m podman_compose")
if not defined COMPOSE (
    echo No compose tool found. Install Docker Desktop, or: pip install podman-compose
    exit /b 1
)

if /i "%CMD%"=="build"   goto build
if /i "%CMD%"=="run"     goto run
if /i "%CMD%"=="up"      goto up
if /i "%CMD%"=="down"    goto down
if /i "%CMD%"=="restart" goto restart
if /i "%CMD%"=="logs"    goto logs
if /i "%CMD%"=="ps"      goto ps
goto usage

:build
%COMPOSE% -f "%COMPOSE_FILE%" build
goto end

:run
%COMPOSE% -f "%COMPOSE_FILE%" up -d
call :urls
goto end

:up
%COMPOSE% -f "%COMPOSE_FILE%" up --build -d
call :urls
goto end

:down
%COMPOSE% -f "%COMPOSE_FILE%" down
goto end

:restart
%COMPOSE% -f "%COMPOSE_FILE%" down
%COMPOSE% -f "%COMPOSE_FILE%" up --build -d
call :urls
goto end

:logs
%COMPOSE% -f "%COMPOSE_FILE%" logs -f
goto end

:ps
%COMPOSE% -f "%COMPOSE_FILE%" ps
goto end

:urls
echo.
echo Frontend: http://localhost:5173
echo Backend : http://localhost:8000/docs
echo MongoDB : localhost:27018
exit /b 0

:usage
echo Usage: podman.cmd [build ^| run ^| up ^| down ^| restart ^| logs ^| ps]
echo   build    build the images
echo   run      start database, backend, frontend (no rebuild)
echo   up       build + start (default)
echo   down     stop and remove containers
echo   restart  down, then build + start
echo   logs     follow logs
echo   ps       list services
exit /b 1

:end
endlocal
