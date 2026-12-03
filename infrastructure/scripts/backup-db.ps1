# Backs up the local SQLite database to a timestamped copy.
#
#   ./infrastructure/scripts/backup-db.ps1
#   ./infrastructure/scripts/backup-db.ps1 -Source ..\..\database\app.db
#
# SQLite keeps all data in a single file, so a backup is just a copy. Stop the
# dev server (or just accept a point-in-time snapshot) before running.

param(
  [string]$Source,
  [string]$Destination
)

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

if (-not $Source) { $Source = Join-Path $root "database\app.db" }
if (-not $Destination) { $Destination = Join-Path $root "database\backups" }

if (-not (Test-Path $Source)) {
  Write-Error "No SQLite database found at $Source. Run 'npm run db:deploy' first."
  exit 1
}

New-Item -ItemType Directory -Force -Path $Destination | Out-Null

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$target = Join-Path $Destination "app-$stamp.db"

Copy-Item -Path $Source -Destination $target -Force
Write-Host "Backed up $Source -> $target"
