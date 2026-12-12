@echo off
cd /d "c:\Users\tunii\OneDrive\Desktop\clearrTl-main\clear\backend"
if not exist "logs" mkdir "logs"
:loop
node server.js >> "logs\backend.log" 2>&1
timeout /t 2 /nobreak > nul
goto loop
