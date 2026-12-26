# Shared by backup.ps1 and restore.ps1.
$BackupName = '^fw-\d{4}-\d{2}-\d{2}_\d{6}\.db$'

function Read-BackupSettings([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { throw "No settings file at $Path. Copy settings.example.psd1 to settings.psd1 and fill it in." }
  $s = Import-PowerShellDataFile -LiteralPath $Path
  # Set first, so that a mistake in the other settings is logged too.
  if ($s.LogFile) { $script:LogFile = $s.LogFile }
  foreach ($k in 'DbFile', 'BackupFolder', 'LogFile') {
    if (-not $s[$k]) { throw "$k is missing from $Path" }
    if (-not [IO.Path]::IsPathRooted($s[$k])) { throw "$k must be a full path, not '$($s[$k])'" }
  }
  if (-not ($s.Keep -is [int]) -or $s.Keep -lt 1) { throw "Keep must be a whole number, 1 or more" }
  if (-not $s.NodeExe) { $s.NodeExe = 'node' }
  $s
}

function Write-BackupLog([string]$Text) {
  Write-Host $Text
  if (-not $script:LogFile) { return }
  try {
    $dir = Split-Path -Parent $script:LogFile
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    Add-Content -LiteralPath $script:LogFile -Encoding UTF8 -Value "$(Get-Stamp 'yyyy-MM-dd HH:mm:ss')  $Text"
  } catch { Write-Host "Could not write to the log: $($_.Exception.Message)" }
}

function Get-Stamp([string]$Format = 'yyyy-MM-dd_HHmmss') {
  (Get-Date).ToString($Format, [Globalization.CultureInfo]::InvariantCulture)
}

# Copies a database, checks the copy, and returns how many FWs and versions it holds.
function Copy-FwDatabase([string]$From, [string]$To, [string]$NodeExe) {
  $out = & $NodeExe (Join-Path $PSScriptRoot 'copy-db.mjs') $From $To
  $code = $LASTEXITCODE
  $r = $null
  try { $r = $out | Select-Object -Last 1 | ConvertFrom-Json } catch { }
  if ($r -and $r.error) { throw $r.error }
  if ($code -ne 0 -or -not $r -or -not $r.ok) { throw "Copying the database failed (node exit code $code). $out" }
  $r
}

# Copies made by backup.ps1, newest first. Other files in the folder are never listed or deleted.
function Get-FwBackups([string]$Folder) {
  @(Get-ChildItem -LiteralPath $Folder -File | Where-Object { $_.Name -match $BackupName } | Sort-Object Name -Descending)
}
