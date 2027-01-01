@echo off
rem START: controleert of alles er is en zet daarna de bot online.
title Pizza Helper
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is nog niet geinstalleerd.
  echo Download de LTS-versie op https://nodejs.org en start dit bestand daarna opnieuw.
  pause
  exit /b 1
)
if not exist .env (
  >.env echo DISCORD_TOKEN=
  echo Kladblok gaat nu open. Plak je token direct achter DISCORD_TOKEN=
  echo Sla op met Ctrl+S en sluit Kladblok.
  start /wait notepad .env
)
if not exist node_modules\.package-lock.json (
  echo Onderdelen installeren. Dit duurt een paar minuten, start de bot niet nog een keer...
  call npm install --omit=dev
  if errorlevel 1 (
    echo Installeren is mislukt.
    pause
    exit /b 1
  )
)
node --env-file=.env src\index.js
echo De bot is gestopt.
pause
