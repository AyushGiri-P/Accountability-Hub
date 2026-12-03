# Infrastructure

The application uses a **file-based SQLite database** at `database/app.db`. There
is no database server, no container and no cloud dependency to provision, so the
only infrastructure concern is keeping the schema migrated and the file backed
up.

## What lives here

| Path                          | Purpose                                                        |
| ----------------------------- | -------------------------------------------------------------- |
| `scripts/backup-db.ps1`       | Copy `database/app.db` to `database/backups/app-<timestamp>.db` |
| `scripts/backup-db.sh`        | Same, for bash                                                  |

## Common operations

```powershell
# Create / update the database from the committed migrations
npm run db:deploy

# Back up the current database file
./infrastructure/scripts/backup-db.ps1
```

```bash
npm run db:deploy
./infrastructure/scripts/backup-db.sh
```

## Notes

- `database/app.db` is git-ignored; the schema and `database/migrations/` are
  committed and remain the source of truth.
- To rebuild the database from scratch, delete `database/app.db` and run
  `npm run db:deploy` again.
- The previous PostgreSQL/Docker setup was removed as part of the SQLite
  migration. Its historical migration is archived under
  `database/archive/postgresql/` for reference only.
