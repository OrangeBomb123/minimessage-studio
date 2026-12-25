@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

if not exist "dist\index.html" (
  echo 正在构建 MiniMessage Studio...
  if not exist "node_modules" (
    call npm install --no-audit --no-fund
    if errorlevel 1 (
      echo 依赖安装失败，请确认已安装 Node.js 18 或更高版本。
      pause
      exit /b 1
    )
  )
  call npm run build
  if errorlevel 1 (
    echo 构建失败，请查看上方错误信息。
    pause
    exit /b 1
  )
)

start "" "%~dp0dist\index.html"
