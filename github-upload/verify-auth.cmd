@echo off
title Employee CRUD API - verify all 5 auth methods
cd /d "%~dp0"
node verify-auth.js %1
echo.
pause
