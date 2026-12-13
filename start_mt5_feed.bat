@echo off
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo Run setup_mt5_feed.bat first.
  exit /b 1
)

if not defined MT5_SYMBOL_XAUUSD set "MT5_SYMBOL_XAUUSD=XAUUSDm"

".venv\Scripts\python.exe" "mt5_feed_server.py"
