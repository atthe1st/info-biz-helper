@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
set PYTHONDONTWRITEBYTECODE=1
where py >nul 2>nul
if errorlevel 1 goto use_python
py -3 -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>nul
if errorlevel 1 goto use_python
py -3 server.py %*
goto finished
:use_python
python -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>nul
if errorlevel 1 goto local_python
python server.py %*
goto finished
:local_python
set "PYTHON_BIN="
for /d %%D in ("%LOCALAPPDATA%\Programs\Python\Python3*") do call :try_python "%%~fD\python.exe"
if not defined PYTHON_BIN goto missing
"%PYTHON_BIN%" server.py %*
goto finished
:try_python
if defined PYTHON_BIN exit /b
if not exist "%~1" exit /b
"%~1" -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>nul
if not errorlevel 1 set "PYTHON_BIN=%~1"
exit /b
:missing
echo Python 3.10 or newer is required.
echo Please install Python, then run START.cmd again.
:finished
echo.
echo The program has stopped. Press any key to close.
pause >nul
endlocal
