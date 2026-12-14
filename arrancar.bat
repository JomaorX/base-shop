@echo off
chcp 65001 >nul
title Tienda - local
cd /d "%~dp0"

where node >nul 2>nul || (echo Falta Node.js. Instala la version 22 o 24 desde nodejs.org & pause & exit /b 1)
docker info >nul 2>nul || (echo Docker Desktop no esta en marcha. Abrelo, espera a que ponga "Engine running" y vuelve a abrir este archivo. & pause & exit /b 1)

if not exist "storefront\.env" (
  echo Primera vez: preparando la base de datos y las dependencias. Tarda unos minutos...
  call npm.cmd run preparar || (echo. & echo Algo ha fallado. Copia el error de arriba y pasaselo a Claude. & pause & exit /b 1)
)

echo.
echo Arrancando la tienda y el panel. El navegador se abrira solo en unos segundos.
echo Para parar todo, cierra esta ventana o pulsa Ctrl+C.
echo.
start "" cmd /c "timeout /t 45 >nul & start http://localhost:8000/es & start http://localhost:9000/app"
call npm.cmd run dev
pause
