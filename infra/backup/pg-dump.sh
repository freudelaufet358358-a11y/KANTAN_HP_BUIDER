#!/bin/sh
# Nightly PostgreSQL backup. Install on the Docker host with:
#
#   0 3 * * * /opt/kantan/infra/backup/pg-dump.sh >> /var/log/kantan-backup.log 2>&1
#
# Restore procedure is documented in docs/OPERATIONS.md.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/opt/kantan/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
COMPOSE_FILE="${COMPOSE_FILE:-/opt/kantan/infra/docker-compose.yml}"
ENV_FILE="${ENV_FILE:-/opt/kantan/.env}"

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/kantan-$TIMESTAMP.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "==> Dumping database to $OUT"
# --clean --if-exists makes the dump replayable onto a non-empty database.
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" exec -T postgres \
	pg_dump -U "${POSTGRES_USER:-kantan}" -d "${POSTGRES_DB:-kantan}" --clean --if-exists \
	| gzip -9 >"$OUT"

# A dump that cannot be read back is not a backup.
if ! gzip -t "$OUT"; then
	echo "!! Backup failed integrity check, removing $OUT" >&2
	rm -f "$OUT"
	exit 1
fi

echo "==> Backup complete: $(du -h "$OUT" | cut -f1)"

echo "==> Pruning backups older than $RETENTION_DAYS days"
find "$BACKUP_DIR" -name 'kantan-*.sql.gz' -type f -mtime "+$RETENTION_DAYS" -delete

echo "==> Done"
