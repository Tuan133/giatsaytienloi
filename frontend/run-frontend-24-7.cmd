@echo off
cd /d "c:\Users\tunii\OneDrive\Desktop\clearrTl-main\clear\frontend"
if not exist "logs" mkdir "logs"
:loop
call npx vite --host >> "logs\frontend.log" 2>&1
timeout /t 2 /nobreak > nul
goto loop
