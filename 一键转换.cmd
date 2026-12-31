@echo off
setlocal
chcp 65001 >nul
if not "%~2"=="" (
  echo 请一次拖入一个教程文件夹。
  pause
  exit /b 1
)
if "%~1"=="" (
  "%~dp0app\node.exe" "%~dp0app\md-to-html.mjs"
) else (
  "%~dp0app\node.exe" "%~dp0app\md-to-html.mjs" "%~f1"
)
if errorlevel 1 (
  echo 转换失败，请检查上方提示。
  pause
  exit /b 1
)
if "%~1"=="" pause
