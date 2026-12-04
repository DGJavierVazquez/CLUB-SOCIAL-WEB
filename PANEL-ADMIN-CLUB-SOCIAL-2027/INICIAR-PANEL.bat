@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo No se encontro Python. Instala Python 3 desde https://www.python.org/downloads/ y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
start "Servidor Panel Social 2027" cmd /k python app.py
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8766
