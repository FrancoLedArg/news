#!/usr/bin/env bash
# The Checks station: every automated gate a change must pass, run from the repo root.
# Exits non-zero on the first failure. Needs .env (factory/run copies it in) and Docker.
set -euo pipefail
cd "$(dirname "$0")/.."

step() { echo; echo "== checks: $*"; }
fail() { echo "checks: FAIL: $*" >&2; exit 1; }

command -v docker >/dev/null || PATH="$HOME/.docker/bin:$PATH"
if command -v fnm >/dev/null; then eval "$(fnm env --shell bash)"; fnm use --install-if-missing >/dev/null; fi
[ -f .env ] || fail ".env is missing (see Running the app in docs/agents/factory.md)"
set -a; . ./.env; set +a

# Checks get their own database, rebuilt every time, and their own port, so they never touch your dev data or server.
export DATABASE_URL="${DATABASE_URL%/*}/news_checks" PORT=3100

step "install (fails if package.json and pnpm-lock.yaml disagree)"
pnpm install --frozen-lockfile --reporter=silent
pnpm exec playwright install chromium >/dev/null

step "database"
docker compose up -d --wait postgres >/dev/null 2>&1 || fail "PostgreSQL did not start (is Docker Desktop running?)"
docker compose exec -T postgres dropdb -U news --if-exists --force news_checks

step "typecheck"
rm -rf .next/types .next/dev/types # route types left by an earlier build would point at deleted pages
pnpm -s typecheck

step "lint"
pnpm -s lint

step "formatting"
pnpm exec prettier --check --log-level warn src tests || fail "run pnpm exec prettier --write src tests, then commit the result"

step "generated files are committed"
pnpm -s generate:types >/dev/null
pnpm -s generate:importmap >/dev/null
git diff --exit-code -- src/payload-types.ts 'src/app/(payload)/admin/importMap.js' \
  || fail "run pnpm generate:types and pnpm generate:importmap, then commit the result"

step "schema changes have a migration"
saved="$(mktemp -d)"; cp -R src/migrations "$saved/"
pnpm -s payload migrate:create checks_drift --skip-empty >/dev/null
if ! diff -rq src/migrations "$saved/migrations" >/dev/null; then
  rm -rf src/migrations; mv "$saved/migrations" src/migrations
  fail "collections changed without a migration: run pnpm payload migrate:create <name> and commit it"
fi
rm -rf "$saved"

step "unit tests"
pnpm -s test:int

step "build"
pnpm -s build >/dev/null

step "browser tests"
pnpm -s test:e2e

echo
echo "checks: all green"
