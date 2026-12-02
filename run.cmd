@echo off
setlocal
set "ROOT=%~dp0"
set "CMD=%~1"
if "%CMD%"=="" set "CMD=all"

if /i "%CMD%"=="all"       goto all
if /i "%CMD%"=="db"        goto db
if /i "%CMD%"=="backend"   goto backend
if /i "%CMD%"=="frontend"  goto frontend
if /i "%CMD%"=="stop"      goto stop
if /i "%CMD%"=="_backend"  goto _backend
if /i "%CMD%"=="_frontend" goto _frontend
goto usage

:all
call :db
echo Waiting for the database...
timeout /t 5 /nobreak >nul
call :backend
call :frontend
echo.
echo Frontend: http://localhost:5173
echo Backend : http://localhost:8000/docs
echo MongoDB : localhost:27017
goto end

:db
rem mongod on PATH, then the portable copy in .mongo-bin, otherwise a podman container
set "MONGOD="
where mongod >nul 2>&1 && set "MONGOD=mongod"
if not defined MONGOD for /d %%D in ("%ROOT%.mongo-bin\*") do if exist "%%D\bin\mongod.exe" set "MONGOD=%%D\bin\mongod.exe"
if defined MONGOD (
    if not exist "%ROOT%.mongo-data" mkdir "%ROOT%.mongo-data"
    start "MongoDB" cmd /k ""%MONGOD%" --dbpath "%ROOT%.mongo-data" --port 27017"
    exit /b 0
)
podman start listic-mongo >nul 2>&1 && (echo MongoDB container started. & exit /b 0)
podman run -d --name listic-mongo -p 27017:27017 mongo:latest
exit /b 0

:backend
start "Backend" cmd /k call "%~f0" _backend
exit /b 0

:frontend
start "Frontend" cmd /k call "%~f0" _frontend
exit /b 0

:_backend
cd /d "%ROOT%backend"
if not exist .venv\Scripts\python.exe python -m venv .venv
set "VPY=%ROOT%backend\.venv\Scripts\python.exe"
"%VPY%" -c "import uvicorn, fastapi, motor" >nul 2>&1 || "%VPY%" -m pip install -r requirements.txt
set "MONGODB_URL=mongodb://127.0.0.1:27017"
set "DATA_PATH_RESEARCHERS=%ROOT%listic-database\listic personnes\listic_personnes.complete_structure.json"
set "DATA_PATH_PROJECTS=%ROOT%listic-database\listic_projet\listic_projets.complete_structure.json"
set "DATA_PATH_DOCTORANTS=%ROOT%listic-database\listic personnes\listic_personnes.doctorants.json"
"%VPY%" -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
goto end

:_frontend
cd /d "%ROOT%frontend"
if not exist node_modules call npm.cmd install
call npm.cmd run dev
goto end

:stop
podman stop listic-mongo >nul 2>&1
taskkill /fi "WINDOWTITLE eq Backend*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq Frontend*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq MongoDB*" /t /f >nul 2>&1
echo Stopped.
goto end

:usage
echo Usage: run.cmd [all ^| db ^| backend ^| frontend ^| stop]
echo   all       start database, backend, frontend locally (default)
echo   db        start only the database
echo   backend   start only the backend (uvicorn, port 8000)
echo   frontend  start only the frontend (vite, port 5173)
echo   stop      stop everything started by this script
echo Container workflow: see podman.cmd
exit /b 1

:end
endlocal
