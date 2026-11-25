# Stops staging and removes its scheduled tasks. Data in %LOCALAPPDATA%\fw-staging\data is kept.
foreach ($t in "FW Staging App", "FW Staging Tunnel") {
  if (Get-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $t
    Unregister-ScheduledTask -TaskName $t -Confirm:$false
  }
}
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like "*fw-staging*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" |
  Where-Object { $_.CommandLine -like "*localhost:8787*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Write-Host "Staging stopped."
