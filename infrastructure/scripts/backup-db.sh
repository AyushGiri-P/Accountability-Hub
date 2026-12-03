#!/usr/bin/env bash
# Backs up the local SQLite database to a timestamped copy.
#
#   ./infrastructure/scripts/backup-db.sh
#   ./infrastructure/scripts/backup-db.sh database/app.db database/backups
#
# SQLite keeps all data in a single file, so a backup is just a copy. Stop the
# dev server (or just accept a point-in-time snapshot) before running.

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$script_dir/../.." && pwd)"

source_db="${1:-$root/database/app.db}"
dest_dir="${2:-$root/database/backups}"

if [ ! -f "$source_db" ]; then
  echo "No SQLite database found at $source_db. Run 'npm run db:deploy' first." >&2
  exit 1
fi

mkdir -p "$dest_dir"
target="$dest_dir/app-$(date +%Y%m%d-%H%M%S).db"
cp "$source_db" "$target"
echo "Backed up $source_db -> $target"
