# Prints the current public staging address (it changes each time the tunnel restarts).
$Log = Join-Path $env:LOCALAPPDATA "fw-staging\logs\tunnel.log"
for ($i = 0; $i -lt 30; $i++) {
  if (Test-Path $Log) {
    $m = Select-String -Path $Log -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" | Select-Object -Last 1
    if ($m) { Write-Host "Staging: $($m.Matches[0].Value)"; exit 0 }
  }
  Start-Sleep -Seconds 1
}
Write-Host "No tunnel address yet. Check $Log"
exit 1
