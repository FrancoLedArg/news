#!/usr/bin/env bash
# Self-test for factory/run's local logic: catching up with main, test copies, busy markers.
# Runs on a throwaway clone with a local stand-in for GitHub; GitHub writes are stubbed.
# Needs Docker and the secrets file. Run after changing factory/run: factory/selftest.sh
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
S="$(mktemp -d)"

# A stand-in remote with: main, a branch that is behind main, one that conflicts with main, and one to run.
git clone -q --bare "$ROOT" "$S/origin.git"
git clone -q "$S/origin.git" "$S/work"
( cd "$ROOT" && git ls-files -mo --exclude-standard -z | rsync -a --from0 --files-from=- ./ "$S/work/" )
page='src/app/(frontend)/page.tsx'
cd "$S/work"
git add -A && git commit -qm base --allow-empty && git push -q origin HEAD:main
edit() { git checkout -qB "$1" origin/main && perl -0pi -e "s/<h1([^>]*)>[^<]*</<h1\$1>$2</" "$page" && git commit -qam "$1" && git push -q origin "$1"; }
git fetch -q origin
edit pr-run "Prueba de copia." ; edit pr-conflict "Conflicto."
git checkout -qB pr-behind origin/main && echo "// behind" >>tests/helpers/login.ts && git commit -qam behind && git push -q origin pr-behind
edit tmp-main "Main avanzó." && git push -q origin tmp-main:main

export FACTORY_HOME="$S/fh"
sed '/^# ---------- main/,$d' "$ROOT/factory/run" >"$S/lib.sh"
# shellcheck source=/dev/null
. "$S/lib.sh"
set +e
trap 'cd /; stop_copy 999 >/dev/null 2>&1; db_drop news_pr_999 >/dev/null 2>&1; rm -rf "$S"' EXIT
REPO_ROOT="$S/work"; cd "$REPO_ROOT"; use_tools
comment() { cat >/dev/null; }; add_label() { :; }; rm_label() { :; }; fail_count() { echo 1; }
git fetch -q origin

fails=0
check() { if eval "$2"; then echo "PASS: $1"; else echo "FAIL: $1"; fails=$((fails + 1)); fi; }

new_run selftest 1 2>/dev/null
git worktree add -q --detach "$WT" origin/main; rc=0; sync_pr 1 main x 2>/dev/null || rc=$?
check "an up-to-date branch is left alone" '[ $rc = 0 ]'; git worktree remove --force "$WT"
git worktree add -q --detach "$WT" origin/pr-behind; rc=0; sync_pr 2 pr-behind x 2>/dev/null || rc=$?
git fetch -q origin
check "a branch behind main gets main merged in and pushed" '[ $rc = 10 ] && git merge-base --is-ancestor origin/main origin/pr-behind'
git worktree remove --force "$WT"
git worktree add -q --detach "$WT" origin/pr-conflict; rc=0; sync_pr 3 pr-conflict x 2>/dev/null || rc=$?
check "a conflict is reported and leaves no half-merge" '[ $rc = 20 ] && [ -z "$(git -C "$WT" status --porcelain)" ]'
git worktree remove --force "$WT"

start_copy 999 pr-run 2>/dev/null
check "a test copy runs the PR's version on its own port" 'curl -s "$(copy_url 999)" | grep -q "Prueba de copia."'
check "a test copy has its own database" 'compose exec -T postgres psql -U news -d news -tAc "select 1 from pg_database where datname = '"'"'news_pr_999'"'"'" | grep -q 1'
pid="$(cat "$(copy_dir 999)/pid")"
stop_copy 999; sleep 2
check "stopping a test copy frees its port, processes and folder" \
  '! lsof -ti "tcp:$(copy_port 999)" -sTCP:LISTEN >/dev/null && ! pgrep -g "$pid" >/dev/null && [ ! -d "$(copy_dir 999)" ]'

mkdir -p "$FACTORY_HOME/locks/77" "$FACTORY_HOME/locks/78"
sleep 300 & spid=$!; echo "$spid" >"$FACTORY_HOME/locks/77/pid"; echo 999999 >"$FACTORY_HOME/locks/78/pid"
check "a live process that is not factory/run does not hold a marker" '! lock_alive "$FACTORY_HOME/locks/77"'
kill "$spid" 2>/dev/null
clear_stale 2>/dev/null
check "busy markers of dead runs are cleared" '[ ! -d "$FACTORY_HOME/locks/77" ] && [ ! -d "$FACTORY_HOME/locks/78" ]'

echo "selftest: $fails failed"
[ "$fails" = 0 ]
