# Copies the FW database to the backup folder as fw-<date>_<time>.db. The app can stay on.
# Each copy is checked before it counts; then copies beyond the number to keep are deleted.
# Exit code 0 = good backup, 1 = failed (the reason is in the log). Setup: README, "Backup and restore".
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup\backup.ps1
param([string]$Settings = (Join-Path $PSScriptRoot 'settings.psd1'))
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$temp = $null; $partial = $null; $code = 0
try {
  $s = Read-BackupSettings $Settings
  # Not created here: a missing folder usually means the disk or NAS isn't connected.
  if (-not (Test-Path -LiteralPath $s.BackupFolder -PathType Container)) { throw "The backup folder $($s.BackupFolder) can't be reached. Is the disk or NAS connected?" }

  $name = "fw-$(Get-Stamp).db"
  $final = Join-Path $s.BackupFolder $name
  $partial = "$final.partial"
  # SQLite works on a local file; the backup folder, maybe on a NAS, only gets a plain file copy.
  $temp = Join-Path ([IO.Path]::GetTempPath()) "fw-backup-$([guid]::NewGuid()).db"
  $r = Copy-FwDatabase $s.DbFile $temp $s.NodeExe
  Copy-Item -LiteralPath $temp -Destination $partial
  if ((Get-FileHash -LiteralPath $temp).Hash -ne (Get-FileHash -LiteralPath $partial).Hash) { throw "The copy in $($s.BackupFolder) doesn't match the original. Check that disk." }
  Move-Item -LiteralPath $partial -Destination $final
  Write-BackupLog "OK: $final ($($r.fws) FWs, $($r.versions) versions)"
  if ([IO.Path]::GetPathRoot($s.DbFile) -eq [IO.Path]::GetPathRoot($s.BackupFolder)) { Write-BackupLog "WARNING: the backup folder is on the same drive as the database. If that disk fails, both are lost." }

  # Only after a good backup, so failed runs never use up the good copies.
  foreach ($old in (Get-FwBackups $s.BackupFolder | Where-Object { $_.Name -ne $name } | Select-Object -Skip ($s.Keep - 1))) {
    try { Remove-Item -LiteralPath $old.FullName -Force } catch { Write-BackupLog "WARNING: could not delete the old copy $($old.Name): $($_.Exception.Message)" }
  }
} catch {
  Write-BackupLog "FAILED: $($_.Exception.Message)"
  $code = 1
} finally {
  if ($temp) { Remove-Item -LiteralPath $temp, "$temp-journal", $partial -Force -ErrorAction SilentlyContinue }
}
exit $code
