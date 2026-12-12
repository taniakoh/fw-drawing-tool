# Builds the app and (re)installs it as the local staging copy, starts it as a
# scheduled task that also runs at logon, and publishes it with Tailscale Funnel.
# Usage (from the repo root): powershell -ExecutionPolicy Bypass -File scripts\staging\deploy.ps1
$ErrorActionPreference = "Stop"
$Root   = Join-Path $env:LOCALAPPDATA "fw-staging"
$App    = Join-Path $Root "app"
$Data   = Join-Path $Root "data"
$Logs   = Join-Path $Root "logs"
$Port   = 8787
New-Item -ItemType Directory -Force -Path $App, $Data, $Logs | Out-Null

Write-Host "Building..."
npm run build
if ($LASTEXITCODE -ne 0) { throw "Build failed" }

Write-Host "Stopping running staging tasks..."
if (Get-ScheduledTask -TaskName "FW Staging App" -ErrorAction SilentlyContinue) { Stop-ScheduledTask -TaskName "FW Staging App" }
# The Cloudflare quick tunnel used before Tailscale Funnel: remove it if still there.
if (Get-ScheduledTask -TaskName "FW Staging Tunnel" -ErrorAction SilentlyContinue) {
  Stop-ScheduledTask -TaskName "FW Staging Tunnel"
  Unregister-ScheduledTask -TaskName "FW Staging Tunnel" -Confirm:$false
}
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like "*fw-staging*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" |
  Where-Object { $_.CommandLine -like "*localhost:8787*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Start-Sleep -Seconds 1

Write-Host "Copying build to $App ..."
if (Test-Path (Join-Path $App "dist")) { Remove-Item -Recurse -Force (Join-Path $App "dist") }
Copy-Item -Recurse dist (Join-Path $App "dist")
Copy-Item package.json, package-lock.json $App -Force
Push-Location $App
# --ignore-scripts: better-sqlite3 ships Windows prebuilds, but npm ci would still
# try a node-gyp compile, which fails without Visual Studio Build Tools.
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "npm ci failed" }
Pop-Location

$Node = (Get-Command node).Source
$Tailscale = (Get-Command tailscale -ErrorAction SilentlyContinue).Source
if (-not $Tailscale) { $Tailscale = Join-Path $env:ProgramFiles "Tailscale\tailscale.exe" }
if (-not (Test-Path $Tailscale)) { throw "Tailscale not found. Install it and sign in (see README)" }

# Wrapper script so the task sets its env and logs to a file.
$AppCmd = Join-Path $Root "run-app.cmd"
@"
@echo off
set PORT=$Port
set DB_FILE=$Data\fw.db
cd /d "$App"
"$Node" "$App\dist\server\main.js" >>"$Logs\app.log" 2>&1
"@ | Set-Content -Encoding ASCII $AppCmd

Remove-Item -ErrorAction SilentlyContinue (Join-Path $Root "run-tunnel.cmd")

$Trigger  = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit 0 -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
# Headless: with a visible console window, closing it would stop staging.
$Action   = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless cmd.exe /c `"$AppCmd`""
Register-ScheduledTask -TaskName "FW Staging App" -Action $Action -Trigger $Trigger -Settings $Settings -Force | Out-Null
Start-ScheduledTask -TaskName "FW Staging App"

# Funnel config is kept by the Tailscale service, so it survives reboots.
# The first time, this prints a link to approve Funnel for the tailnet and waits.
Write-Host "Publishing with Tailscale Funnel..."
& $Tailscale funnel --bg $Port
if ($LASTEXITCODE -ne 0) { throw "tailscale funnel failed" }

& (Join-Path $PSScriptRoot "url.ps1")
