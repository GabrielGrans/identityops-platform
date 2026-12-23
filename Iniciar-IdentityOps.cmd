@echo off
cd /d "%~dp0"
python lab\serve.py
if errorlevel 1 pause
