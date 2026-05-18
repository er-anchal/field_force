@echo off
echo Starting Field Force Backend...
cd /d "%~dp0backend"
call venv\Scripts\activate
python manage.py runserver
pause
