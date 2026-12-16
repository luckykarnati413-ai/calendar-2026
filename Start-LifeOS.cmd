@echo off
cd /d "%~dp0"
echo LifeOS runs only on this computer at http://localhost:8080/
echo Leave this window open while using the local briefing service.
python lifeos.py
if errorlevel 1 pause
