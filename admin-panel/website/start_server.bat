@echo off
title Budhram Travels Local Development Server
echo ========================================================
echo   Starting Budhram Travels Local Web Server...
echo ========================================================
echo.

node server.js
if %errorlevel% neq 0 (
    echo Node.js not found in PATH, trying python...
    python -m http.server 3000 --bind 0.0.0.0
)

pause
