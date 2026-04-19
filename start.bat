@echo off
cd /d C:\Users\zagid\OneDrive\Desktop\test9992

echo ========================================
echo    ЗАПУСК НАВИГАЦИОННОЙ СИСТЕМЫ
echo ========================================
echo.

echo Запуск бэкенда...
start "Backend" cmd /k "cd server && npm start"

timeout /t 2 /nobreak >nul

echo Запуск фронтенда...
start "Frontend" cmd /k "cd client && npm run dev"

timeout /t 3 /nobreak >nul

echo.
echo ========================================
echo    ГОТОВО!
echo ========================================
echo.
echo    Локальный доступ: http://localhost:5173
echo.
echo ========================================

start http://localhost:5173
pause