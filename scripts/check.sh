#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

step() { echo; echo "== check: $*"; }
fail() { echo "check: FAIL: $*" >&2; exit 1; }

# Next.js allows one dev server per folder, and the browser tests start their own.
if lsof -t .next/dev/lock >/dev/null 2>&1; then
  fail "pnpm dev is running in this folder: stop it, then run pnpm check again"
fi

# Every copy of the repo shares one database server and port 3100, so checks take turns.
lock=/tmp/news-checks.lock
if [ -z "${NEWS_CHECK_HAS_LOCK:-}" ]; then
  lockf -s -t 0 -k "$lock" true || echo "check: another copy of the repo is running pnpm check; waiting for it to finish"
  exec env NEWS_CHECK_HAS_LOCK=1 lockf -k "$lock" "$PWD/scripts/check.sh" "$@"
fi

[ -f .env ] || fail ".env is missing (docs/running-the-app.md, first time)"
# Its own database and port, so the checks never touch the dev database or server.
checks_db=news_checks
DATABASE_URL="$(node --env-file=.env -e '
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = "/" + process.argv[1];
  console.log(url.href);
' "$checks_db")"
export DATABASE_URL PORT=3100

step "types"
pnpm -s typecheck

step "lint"
pnpm -s lint

step "formatting"
pnpm -s format:check || fail "run pnpm format, then read what it changed"

step "migrations"
saved="$(mktemp -d)"
cp -Rp src/lib/db/migrations "$saved/"
restore_migrations() {
  rm -rf src/lib/db/migrations
  mv "$saved/migrations" src/lib/db/migrations
  rm -rf "$saved"
}
trap 'restore_migrations; exit 130' INT TERM
if ! pnpm -s db:generate >"$saved/generate.log" 2>&1 </dev/null; then
  cat "$saved/generate.log"
  restore_migrations
  fail "pnpm db:generate failed"
fi
if ! diff -r "$saved/migrations" src/lib/db/migrations >/dev/null; then
  restore_migrations
  fail "src/lib/db/schema.ts changed without its migration: run pnpm db:generate, read the new SQL and commit it with the schema"
fi
trap - INT TERM
rm -rf "$saved"

step "database"
docker compose up -d --wait >/dev/null || fail "PostgreSQL did not start: is Docker Desktop running?"
docker compose exec -T postgres dropdb -U news --if-exists --force "$checks_db"
pnpm -s db:migrate

step "Vitest"
pnpm -s test:int

step "build"
pnpm -s build

step "Playwright"
pnpm -s test:e2e

echo
echo "check: all green"
