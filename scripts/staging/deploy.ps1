# Builds the app and (re)installs it as the local staging copy, then starts it
# and a Cloudflare quick tunnel as scheduled tasks that also run at logon.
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
foreach ($t in "FW Staging App", "FW Staging Tunnel") {
  if (Get-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue) { Stop-ScheduledTask -TaskName $t }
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
$Cloudflared = Join-Path $Root "bin\cloudflared.exe"
if (-not (Test-Path $Cloudflared)) { $Cloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source }
if (-not $Cloudflared) { throw "cloudflared not found. Put cloudflared-windows-amd64.exe at $Root\bin\cloudflared.exe (see README)" }

# Wrapper scripts so each task sets its env and logs to a file.
$AppCmd = Join-Path $Root "run-app.cmd"
@"
@echo off
set PORT=$Port
set DB_FILE=$Data\fw.db
cd /d "$App"
"$Node" "$App\dist\server\main.js" >>"$Logs\app.log" 2>&1
"@ | Set-Content -Encoding ASCII $AppCmd

$TunnelCmd = Join-Path $Root "run-tunnel.cmd"
@"
@echo off
"$Cloudflared" tunnel --no-autoupdate --url http://localhost:$Port > "$Logs\tunnel.log" 2>&1
"@ | Set-Content -Encoding ASCII $TunnelCmd

$Trigger  = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit 0 -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
foreach ($pair in @(@("FW Staging App", $AppCmd), @("FW Staging Tunnel", $TunnelCmd))) {
  $Action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c `"$($pair[1])`""
  Register-ScheduledTask -TaskName $pair[0] -Action $Action -Trigger $Trigger -Settings $Settings -Force | Out-Null
  Start-ScheduledTask -TaskName $pair[0]
}

& (Join-Path $PSScriptRoot "url.ps1")
