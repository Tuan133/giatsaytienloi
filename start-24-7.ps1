# TLaundry 24/7 Runner (Backend Firebase Firestore + Frontend Vite)
$ErrorActionPreference = 'SilentlyContinue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root 'backend'
$frontendDir = Join-Path $root 'frontend'
$backendLogsDir = Join-Path $backendDir 'logs'
$frontendLogsDir = Join-Path $frontendDir 'logs'
if (-not (Test-Path $backendLogsDir)) { New-Item -ItemType Directory -Path $backendLogsDir | Out-Null }
if (-not (Test-Path $frontendLogsDir)) { New-Item -ItemType Directory -Path $frontendLogsDir | Out-Null }

# Free ports 5001 and 5173 if old instances are stuck
foreach ($port in @(5001, 5173)) {
  $pids = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($p in $pids) {
    if ($p -and $p -ne 0) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue }
  }
}

Start-Sleep -Milliseconds 500

# Start Backend (Firebase Firestore API on port 5001) with auto-restart watchdog
$backendCmd = "while (`$true) { node server.js *>> '$backendLogsDir\backend.log'; Start-Sleep -Seconds 2 }"
Start-Process powershell -ArgumentList "-NoProfile -WindowStyle Hidden -Command `"Set-Location '$backendDir'; $backendCmd`"" -WindowStyle Hidden

# Start Frontend (Vite dev server on port 5173) with auto-restart watchdog
$frontendCmd = "while (`$true) { npx vite --host *>> '$frontendLogsDir\frontend.log'; Start-Sleep -Seconds 2 }"
Start-Process powershell -ArgumentList "-NoProfile -WindowStyle Hidden -Command `"Set-Location '$frontendDir'; $frontendCmd`"" -WindowStyle Hidden

Write-Host "TLaundry Backend (Firebase) & Frontend started in 24/7 background mode."
