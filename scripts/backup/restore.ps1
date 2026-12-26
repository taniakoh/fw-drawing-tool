# Puts a backup back as the app's database. Stop the app first.
# The current database is moved to a "set-aside" folder beside it, never overwritten or deleted.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup\restore.ps1            lists the backups
#        powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup\restore.ps1 -Backup X  restores X (a name from the list, or a full path)
param([string]$Backup, [string]$Settings = (Join-Path $PSScriptRoot 'settings.psd1'))
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$new = $null; $code = 0
try {
  $s = Read-BackupSettings $Settings
  $db = $s.DbFile

  if (-not $Backup) {
    $list = Get-FwBackups $s.BackupFolder
    if (-not $list) { throw "There are no backups in $($s.BackupFolder)" }
    Write-Host "Backups in $($s.BackupFolder), newest first (the name is the date and time):"
    foreach ($f in $list) { Write-Host "  $($f.Name)" }
    Write-Host "Nothing has changed. To restore one, stop the app, then run this again with: -Backup $($list[0].Name)"
    exit 0
  }

  $from = if ([IO.Path]::IsPathRooted($Backup)) { $Backup } else { Join-Path $s.BackupFolder $Backup }
  if (-not (Test-Path -LiteralPath $from -PathType Leaf)) { throw "There is no backup at $from" }

  # The app keeps the file open as long as it runs, so asking for it alone fails while it does.
  if (Test-Path -LiteralPath $db) {
    try { [IO.File]::Open($db, 'Open', 'ReadWrite', 'None').Close() }
    catch { throw "The database is in use or can't be opened. Stop the app (and wait for any running backup), then try again. $($_.Exception.Message)" }
  }

  # Copied and checked beside the database before anything is moved.
  $stamp = Get-Stamp
  $new = "$db.restoring-$stamp"
  $r = Copy-FwDatabase $from $new $s.NodeExe

  # fw.db-wal can hold the latest saves, so it goes with its database. Left behind, it would damage the restored one.
  $aside = Join-Path (Join-Path (Split-Path -Parent $db) 'set-aside') $stamp
  $moved = @()
  try {
    foreach ($f in $db, "$db-wal", "$db-shm") {
      if (-not (Test-Path -LiteralPath $f)) { continue }
      if (-not $moved) { New-Item -ItemType Directory -Path $aside | Out-Null }
      $to = Join-Path $aside (Split-Path -Leaf $f)
      Move-Item -LiteralPath $f -Destination $to
      $moved += , @($f, $to)
    }
    Move-Item -LiteralPath $new -Destination $db
  } catch {
    $why = $_.Exception.Message
    try { foreach ($m in $moved) { Move-Item -LiteralPath $m[1] -Destination $m[0] } }
    catch { throw "Nothing was restored, and the current database is in ${aside}: move its files back to $(Split-Path -Parent $db) by hand. $why" }
    throw "Nothing was restored; the current database is back in place. $why"
  }
  Write-BackupLog "RESTORED: $from ($($r.fws) FWs, $($r.versions) versions)"
  if ($moved) { Write-BackupLog "The database from before is kept in $aside" }
  Write-Host "Now start the app again."
} catch {
  Write-BackupLog "RESTORE FAILED: $($_.Exception.Message)"
  $code = 1
} finally {
  if ($new) { Remove-Item -LiteralPath $new, "$new-journal" -Force -ErrorAction SilentlyContinue }
}
exit $code
