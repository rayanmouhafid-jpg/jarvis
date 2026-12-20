@echo off
title Diagnostico de JARVIS
echo.
echo   Arrancando Jarvis en modo diagnostico...
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0sistema\iniciar.ps1" -Diagnostico
