# Stops staging, turns off Tailscale Funnel and removes the scheduled tasks.
# Data in %LOCALAPPDATA%\fw-staging\data is kept.
foreach ($t in "FW Staging App", "FW Staging Tunnel") {
  if (Get-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $t
    Unregister-ScheduledTask -TaskName $t -Confirm:$false
  }
}
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like "*fw-staging*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$Tailscale = (Get-Command tailscale -ErrorAction SilentlyContinue).Source
if (-not $Tailscale) { $Tailscale = Join-Path $env:ProgramFiles "Tailscale\tailscale.exe" }
if (Test-Path $Tailscale) { & $Tailscale funnel --https=443 off }
Write-Host "Staging stopped."
