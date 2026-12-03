@echo off
title Employee CRUD API - demo server
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies, one moment...
  call npm install || goto :fail
)
echo.
echo Starting the API...  Swagger UI: http://localhost:3000/api-docs
echo Press Ctrl+C to stop.
echo.
call npm start
:fail
echo.
echo Server stopped. Read the message above before closing this window.
pause
