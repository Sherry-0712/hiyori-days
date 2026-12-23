#!/usr/bin/env bash
# 在暫時的本機 Postgres 上套用 migration 並測試 RLS 與獎勵。需要已安裝 PostgreSQL。
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1 || true); [ -n "$BIN" ] && PATH="$BIN:$PATH"
DIR=$(mktemp -d); PORT=${PGTESTPORT:-54329}; RUN=""
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; RUN="runuser -u postgres --"; fi
trap '$RUN env PATH="$PATH" pg_ctl -D "$DIR/db" -m immediate stop >/dev/null 2>&1; rm -rf "$DIR"' EXIT
$RUN env PATH="$PATH" initdb -D "$DIR/db" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
$RUN env PATH="$PATH" pg_ctl -D "$DIR/db" -o "-p $PORT -k $DIR" -l "$DIR/log" -w start >/dev/null
P="psql -h $DIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
$P -f tests/db/stub.sql
for f in supabase/migrations/*.sql; do $P -f "$f"; done
$P -o /dev/null -f tests/db/rls_and_rewards.sql 2>&1 | sed 's/^.*NOTICE:  //'
