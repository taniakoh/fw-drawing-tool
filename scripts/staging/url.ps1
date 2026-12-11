# Prints the public staging address. With Tailscale Funnel it stays the same
# unless the machine or tailnet is renamed in the Tailscale admin console.
$Tailscale = (Get-Command tailscale -ErrorAction SilentlyContinue).Source
if (-not $Tailscale) { $Tailscale = Join-Path $env:ProgramFiles "Tailscale\tailscale.exe" }
if (-not (Test-Path $Tailscale)) { Write-Host "Tailscale not found (see README)"; exit 1 }
$Dns = (& $Tailscale status --json | ConvertFrom-Json).Self.DNSName
if (-not $Dns) { Write-Host "Tailscale is not signed in."; exit 1 }
Write-Host "Staging: https://$($Dns.TrimEnd('.'))"
