# ============================================================
# start.ps1  —  Loan Report Dashboard startup script
# Run from the project root:  .\start.ps1
# ============================================================

$root     = Split-Path -Parent $MyInvocation.MyCommand.Definition
$backend  = Join-Path $root "backend"
$frontend = Join-Path $root "frontend_temp"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Loan Report Dashboard — Starting Up  " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# --- Backend (FastAPI / uvicorn) ---
Write-Host "[1/2] Starting FastAPI backend on port 8000..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList `
    "-NoExit", "-Command", `
    "cd '$backend'; python -m uvicorn main:app --reload --port 8000"

Start-Sleep -Seconds 2

# --- Frontend (Vite dev server) ---
Write-Host "[2/2] Starting Vite frontend on port 5173..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList `
    "-NoExit", "-Command", `
    "cd '$frontend'; npm run dev"

Write-Host ""
Write-Host "Both servers are starting in separate windows." -ForegroundColor Green
Write-Host "Open your browser at: http://localhost:5173" -ForegroundColor Green
Write-Host ""
