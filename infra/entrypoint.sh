#!/bin/sh
# Apply any pending database migrations before serving traffic.
#
# `migrate deploy` only replays committed migration files — it never generates
# or drops anything — so it is safe to run on every container start.
set -e

echo "==> Applying database migrations"
./node_modules/.bin/prisma migrate deploy

echo "==> Starting application"
exec "$@"
