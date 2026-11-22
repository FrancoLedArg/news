#!/usr/bin/env bash
# Self-test for factory/run's local logic: catching up with main, test copies, busy markers, test tickets.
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
# run: a factory/run step the way factory/run runs it, under set -e, so a pipe or command that fails aborts here too.
run() { ( set -e; "$@" ); }
trap 'cd /; stop_copy 999 >/dev/null 2>&1; db_drop news_pr_999 >/dev/null 2>&1; rm -rf "$S"' EXIT
REPO_ROOT="$S/work"; cd "$REPO_ROOT"; use_tools
post_comment() { cat >/dev/null; }; add_label() { :; }; rm_label() { :; }; fail_count() { echo 1; }
git fetch -q origin

fails=0
check() { if eval "$2"; then echo "PASS: $1"; else echo "FAIL: $1"; fails=$((fails + 1)); fi; }

new_run selftest 1 2>/dev/null
git worktree add -q --detach "$WT" origin/main; run sync_pr 1 main x 2>/dev/null; rc=$?
check "an up-to-date branch is left alone" '[ $rc = 0 ]'; git worktree remove --force "$WT"
git worktree add -q --detach "$WT" origin/pr-behind; run sync_pr 2 pr-behind x 2>/dev/null; rc=$?
git fetch -q origin
check "a branch behind main gets main merged in and pushed" '[ $rc = 10 ] && git merge-base --is-ancestor origin/main origin/pr-behind'
git worktree remove --force "$WT"
git worktree add -q --detach "$WT" origin/pr-conflict; run sync_pr 3 pr-conflict x 2>/dev/null; rc=$?
check "a conflict is reported and leaves no half-merge" '[ $rc = 20 ] && [ -z "$(git -C "$WT" status --porcelain)" ]'
git worktree remove --force "$WT"

run start_copy 999 pr-run 2>/dev/null
check "a test copy runs the PR's version on its own port" 'curl -s "$(copy_url 999)" | grep -q "Prueba de copia."'
check "a test copy has its own database" 'compose exec -T postgres psql -U news -d news -tAc "select 1 from pg_database where datname = '"'"'news_pr_999'"'"'" | grep -q 1'
pid="$(cat "$(copy_dir 999)/pid")"
run stop_copy 999; sleep 2
check "stopping a test copy frees its port, processes and folder" \
  '! lsof -ti "tcp:$(copy_port 999)" -sTCP:LISTEN >/dev/null && ! pgrep -g "$pid" >/dev/null && [ ! -d "$(copy_dir 999)" ]'

mkdir -p "$FACTORY_HOME/locks/77" "$FACTORY_HOME/locks/78"
sleep 300 & spid=$!; echo "$spid" >"$FACTORY_HOME/locks/77/pid"; echo 999999 >"$FACTORY_HOME/locks/78/pid"
check "a live process that is not factory/run does not hold a marker" '! lock_alive "$FACTORY_HOME/locks/77"'
kill "$spid" 2>/dev/null
run clear_stale 2>/dev/null
check "busy markers of dead runs are cleared" '[ ! -d "$FACTORY_HOME/locks/77" ] && [ ! -d "$FACTORY_HOME/locks/78" ]'

# ---------- test tickets, against a file-backed stand-in for GitHub ----------
# Items 1.. are folders in $G (labels, comments with author_association, state); the helpers that talk to GitHub are replaced.
G="$S/gh"; mkdir -p "$G"; echo 300 >"$S/gcount"; : >"$G/calls"; : >"$G/ghcalls"
labels_of() { paste -sd' ' "$G/$1/labels"; }
add_label() { grep -qx "$2" "$G/$1/labels" || echo "$2" >>"$G/$1/labels"; }
rm_label() { grep -vx "$2" "$G/$1/labels" >"$G/$1/l.tmp" || true; mv "$G/$1/l.tmp" "$G/$1/labels"; }
speak() { jq -cn --arg a "$1" --arg b "$3" '{author_association: $a, body: $b}' >>"$G/$2/comments"; } # assoc item body
post_comment() { speak OWNER "$1" "$(cat)"; } # the factory writes as the user's own account
comments_json() { cat "$G/$1/comments"; }
issue_body() { cat "$G/$1/body"; }
issue_title() { cat "$G/$1/title"; }
issue_state() { cat "$G/$1/state"; }
close_issue() { echo closed >"$G/$1/state"; }
reopen_issue() { echo open >"$G/$1/state"; }
ensure_label() { echo "$1" >>"$G/labels-created"; }
pr_state() { cat "$G/$1/prstate"; }
pr_branch() { cat "$G/$1/branch"; }
pr_title() { cat "$G/$1/title"; }
pr_body() { cat "$G/$1/body"; }
pr_ticket() { cat "$G/$1/closes" 2>/dev/null || true; }
notify() { echo "notify $*" >>"$G/calls"; }
copy_alive() { [ -e "$G/alive" ]; }
numbers_with_label() { local d; for d in $(ls "$G" | grep -E '^[0-9]+$' | sort -n); do
  grep -qx "$1" "$G/$d/labels" && [ "$(cat "$G/$d/state")" = "${2:-open}" ] && echo "$d"; done; return 0; }
new_item() { # number title body [branch] [closes-number]
  mkdir -p "$G/$1"; : >"$G/$1/labels"; : >"$G/$1/comments"
  printf '%s' "$2" >"$G/$1/title"; printf '%s' "$3" >"$G/$1/body"; echo open >"$G/$1/state"; echo OPEN >"$G/$1/prstate"
  printf '%s' "${4:-}" >"$G/$1/branch"; [ -z "${5:-}" ] || echo "$5" >"$G/$1/closes"
}
# The real create_issue runs on this stand-in for gh, which records the arguments it got (in $G/<n>/args).
gh() {
  if [ "$1 $2" = "issue create" ]; then
    local n a="$*" title; n=$(($(cat "$S/gcount") + 1)); echo "$n" >"$S/gcount"
    while [ $# -gt 0 ]; do [ "$1" != --title ] || title="$2"; shift; done
    new_item "$n" "$title" "$(cat)"; echo "$a" >"$G/$n/args"; echo "https://github.com/o/r/issues/$n"
  elif [ "$1 $2" = "pr create" ]; then # the retro's PR is always #41 here
    local t b h; while [ $# -gt 0 ]; do case "$1" in --title) t="$2";; --body) b="$2";; --head) h="$2";; esac; shift; done; new_item 41 "$t" "$b" "$h"
  elif [ "$1 $2" = "pr view" ]; then echo 41
  elif [ "$1 $2" = "pr ready" ] && [[ "$*" != *--undo* ]]; then :
  else echo "gh $*" >>"$G/ghcalls"; fi # anything that reaches here was not covered by the stand-in
}
# accept and reject only record the call (and what was said), then do what GitHub would show after them.
cmd_accept() { echo "accept $1" >>"$G/calls"; echo MERGED >"$G/$1/prstate"; echo closed >"$G/$1/state"; rm_label "$1" ready-for-acceptance; }
cmd_reject() { printf 'reject %s <%s>\n' "$1" "$(cat)" >>"$G/calls"; rm_label "$1" ready-for-acceptance; add_label "$1" factory:rework; }

ctext() { comments_json "$1" | jq -rs '.[].body'; }
calls() { cat "$G/calls"; }
body_has() { issue_body "$1" | grep -qF -- "$2"; }
nxt() { run cmd_next 2>/dev/null; }
user_pr() { # number title branch: an app PR for ticket $1-1 that is ready for the user, with a test ticket
  new_item "$(($1 - 1))" "Ticket of $2" "## Parent

#1

## What to build

The home page shows $2 in plain words.

## Acceptance criteria

- [ ] Hidden detail $2" && new_item "$1" "$2" "Closes #$(($1 - 1))" "${3:-pr-behind}" "$(($1 - 1))"
  add_label "$1" ready-for-acceptance; touch "$G/alive"
}

# QA pass opens a test ticket
user_pr 11 "Noticias"
run open_test_ticket 11 $'1. Open the test copy.\n2. Look at the news list.' "The home page now lists the latest news. You are deciding whether it looks right." 2>/dev/null
t1="$(test_ticket_of 11)"
check "a QA pass opens a test ticket titled Test: <PR title>, assigned, labelled ready-to-test" \
  '[ -n "$t1" ] && [ "$(issue_title "$t1")" = "Test: Noticias" ] && grep -q -- "--assignee @me" "$G/$t1/args" && labels_of "$t1" | grep -qw ready-to-test && grep -qx ready-to-test "$G/labels-created"'
check "the test ticket holds the copy link, the technical details, the steps, and the line to tell the front desk" \
  'body_has "$t1" "**Test copy:** http://localhost:4011" && body_has "$t1" "The home page shows Noticias in plain words." && body_has "$t1" "2. Look at the news list." && body_has "$t1" "Change: #11" && body_has "$t1" "Ticket: #10" && ! body_has "$t1" "Hidden detail" && body_has "$t1" "Tell the front desk \"looks good\" or \"problem: …\"."'
check "the test ticket ends with its hidden link to the PR, after the technical details" \
  '[ "$(tail -n 1 "$G/$t1/body")" = "<!-- factory:test-for 11 -->" ] && [ "$(tail -n 3 "$G/$t1/body" | head -n 1)" = "Ticket: #10" ] && [ "$(pr_of_test_ticket "$t1")" = 11 ]'
check "the test ticket opens with the plain-words summary, then the copy link, then the steps" \
  '[ "$(head -n 1 "$G/$t1/body")" = "## In plain words" ] && [ "$(sed -n 3p "$G/$t1/body")" = "The home page now lists the latest news. You are deciding whether it looks right." ] && [ "$(sed -n 5p "$G/$t1/body")" = "**Test copy:** http://localhost:4011" ] && [ "$(sed -n 7p "$G/$t1/body")" = "## How to test" ]'
check "the test ticket puts the technical details under a heading that says to skip them, after the steps and the line to the user" \
  'l="$(grep -n "^## Technical details (you can skip this)$" "$G/$t1/body" | cut -d: -f1)"; [ -n "$l" ] && [ "$l" -gt "$(grep -n "^2. Look at the news list.$" "$G/$t1/body" | cut -d: -f1)" ] && [ "$l" -gt "$(grep -n "^Tell the front desk" "$G/$t1/body" | cut -d: -f1)" ] && [ "$(grep -c "^## " "$G/$t1/body")" = 3 ] && [ "$(sed -n "$((l + 2))p" "$G/$t1/body")" = "The home page shows Noticias in plain words." ] && ! sed -n "1,$((l - 1))p" "$G/$t1/body" | grep -qE "Change: #|Ticket: #|What to build"'
check "the PR links to its test ticket, and every factory comment is marked" \
  'ctext 11 | grep -q "Test ticket: #$t1" && [ "$(comments_json 11 | jq -s "[.[] | select(.body | contains(\"<!-- factory -->\"))] | length")" = 1 ] && calls | grep -q "^notify "'

# A later pass after rework: same ticket, new steps, label back
rm_label "$t1" ready-to-test
run open_test_ticket 11 "1. The fixed step." "The news list is fixed." 2>/dev/null
check "a later pass puts new steps on the same ticket and the label back (no second ticket)" \
  '[ "$(ls "$G" | grep -E "^3[0-9][0-9]$" | wc -l | tr -d " ")" = 1 ] && [ "$(ctext "$t1" | grep -c "^## In plain words$")" = 1 ] && ctext "$t1" | grep -q "^The news list is fixed.$" && ctext "$t1" | grep -q "## New steps" && ctext "$t1" | grep -q "1. The fixed step." && ctext "$t1" | grep -q "<!-- factory -->" && labels_of "$t1" | grep -qw ready-to-test'

# "Looks good"
speak OWNER "$t1" "  Looks good, thanks"
check "next puts a \"Looks good\" answer first" '[ "$(nxt)" = "answer $t1" ]'
run cmd_answer "$t1" 2>/dev/null
check "\"Looks good\" accepts the PR, closes the ticket and takes the label off" \
  '[ "$(calls | grep -c "^accept 11$")" = 1 ] && [ "$(issue_state "$t1")" = closed ] && ! labels_of "$t1" | grep -qw ready-to-test'
check "after it was acted on, next does not print the answer again" '[ "$(nxt)" = done ]'

# "Problem: ..."
user_pr 13 "Titulares"; run open_test_ticket 13 "1. Read the headline." 2>/dev/null; t2="$(test_ticket_of 13)"
speak OWNER "$t2" $'problem: the headline is cut\nIt shows "Prue".'
check "next prints a problem answer" '[ "$(nxt)" = "answer $t2" ]'
run cmd_answer "$t2" 2>/dev/null
check "\"Problem: ...\" sends the PR back with the user's text, takes the label off, keeps the ticket open" \
  'calls | grep -q "^reject 13 <problem: the headline is cut$" && calls | grep -q "^It shows \"Prue\".>$" && [ "$(issue_state "$t2")" = open ] && ! labels_of "$t2" | grep -qw ready-to-test && ! labels_of 13 | grep -qw ready-for-acceptance'
rm_label 13 factory:rework
check "after a problem was acted on, next does not print it again" '[ "$(nxt)" = done ]'

# Ignored comments: the factory's own, another account, an older one, no opening words
user_pr 15 "Portada"; run open_test_ticket 15 "1. Look." 2>/dev/null; t3="$(test_ticket_of 15)"
speak OWNER "$t3" "looks good"; echo "Looks good (the factory quoting itself)" | comment "$t3" # the older answer came before the factory's latest comment
speak NONE "$t3" "Looks good"; speak CONTRIBUTOR "$t3" "problem: from a stranger"; speak OWNER "$t3" "thanks, I will test it tomorrow"
check "factory comments, other accounts, older comments and other words are not answers" '[ "$(nxt)" = done ] || [ "$(nxt)" = idle ]'
check "...and nothing was accepted or rejected for them" '! calls | grep -q "^accept 15$" && ! calls | grep -q "^reject 15 "'
speak NONE "$t3" "looks good"; speak OWNER "$t3" $'\n  PROBLEM: the real one'
run cmd_answer "$t3" 2>/dev/null
check "the first answer from the owner counts (any case, leading space), not the stranger's" \
  'calls | grep -q "PROBLEM: the real one" && ! calls | grep -q "stranger" && ! calls | grep -q "^accept 15$"'
rm_label 15 factory:rework

# Restart: the merge happened, the ticket was not closed yet
user_pr 17 "Clima"; run open_test_ticket 17 "1. Look." 2>/dev/null; t4="$(test_ticket_of 17)"
speak OWNER "$t4" "Looks good"; echo MERGED >"$G/17/prstate"; echo closed >"$G/17/state"; rm_label 17 ready-for-acceptance
check "after a restart following the merge, next still prints the answer" '[ "$(nxt)" = "answer $t4" ]'
run cmd_answer "$t4" 2>/dev/null
check "...and it closes the ticket without accepting twice" \
  '! calls | grep -q "^accept 17$" && [ "$(issue_state "$t4")" = closed ] && ! labels_of "$t4" | grep -qw ready-to-test'
# Restart: the PR was already sent back, the label not yet removed
user_pr 19 "Deportes"; run open_test_ticket 19 "1. Look." 2>/dev/null; t5="$(test_ticket_of 19)"
speak OWNER "$t5" "Problem: scores are wrong"; rm_label 19 ready-for-acceptance; add_label 19 factory:rework
run cmd_answer "$t5" 2>/dev/null
check "a problem whose PR was already sent back just takes the label off" '! calls | grep -q "^reject 19 " && ! labels_of "$t5" | grep -qw ready-to-test'
rm_label 19 factory:rework

# A change that moved on (merged by someone else) while the user answered "problem"
user_pr 21 "Mapa"; run open_test_ticket 21 "1. Look." 2>/dev/null; t6="$(test_ticket_of 21)"
speak OWNER "$t6" "Problem: x"; echo MERGED >"$G/21/prstate"; rm_label 21 ready-for-acceptance
run cmd_answer "$t6" 2>/dev/null
check "an answer on a change that moved on leaves a marked note and takes the label off" \
  'ctext "$t6" | grep -q "moved on" && ! labels_of "$t6" | grep -qw ready-to-test && ! calls | grep -q "^reject 21 "'

# Catch-up: a PR already waiting for the user, and a retro PR
new_item 23 "Factory retro after #9" $'The orchestrator never asks the user anything now.\n\n---\n_Proposed by the factory retro. Merge only if you agree._' factory/retro-9
add_label 23 ready-for-acceptance
user_pr 25 "Tiempo"
printf '## QA: pass\n\nAll good.\n\n## How to test\n\n1. Old steps.\n' | comment 25
printf '## QA: pass\n\n## In plain words\n\nThe weather page is new. You decide if it reads well.\n\n## QA report\n\nAll good.\n\n## How to test\n\n1. Newest steps.\n2. Second.\n' | comment 25
check "a ready-for-acceptance PR with no test ticket makes next print ticket <pr>" '[ "$(nxt)" = "ticket 23" ]'
run cmd_ticket 23 2>/dev/null; t7="$(test_ticket_of 23)"
check "a retro PR gets a test ticket that says what it changes and has no test copy link" \
  '[ -n "$t7" ] && [ "$(issue_title "$t7")" = "Test: Factory retro after #9" ] && body_has "$t7" "The orchestrator never asks the user anything now." && ! body_has "$t7" "Proposed by the factory retro" && ! body_has "$t7" "localhost" && body_has "$t7" "no test copy" && labels_of "$t7" | grep -qw ready-to-test'
check "an older retro PR (no plain part) falls back to its title for the plain words and keeps its text as technical details" \
  '[ "$(sed -n 3p "$G/$t7/body")" = "Factory retro after #9" ] && l="$(grep -n "^## Technical details (you can skip this)$" "$G/$t7/body" | cut -d: -f1)" && [ "$(sed -n "$((l + 2))p" "$G/$t7/body")" = "The orchestrator never asks the user anything now." ]'
check "next then asks for the ticket of the next waiting PR" '[ "$(nxt)" = "ticket 25" ]'
run cmd_ticket 25 2>/dev/null; t8="$(test_ticket_of 25)"
check "catch-up uses the latest How to test from the PR's QA comments" \
  'body_has "$t8" "1. Newest steps." && body_has "$t8" "2. Second." && ! body_has "$t8" "Old steps" && ! body_has "$t8" "<!-- factory -->"'
check "catch-up recovers the plain summary from the QA comment, and not the QA report" \
  '[ "$(head -n 1 "$G/$t8/body")" = "## In plain words" ] && [ "$(sed -n 3p "$G/$t8/body")" = "The weather page is new. You decide if it reads well." ] && ! sed -n 1,5p "$G/$t8/body" | grep -q "All good"'
check "with every waiting PR ticketed and its copy alive, next is idle, not done" '[ "$(nxt)" = idle ]'
run cmd_ticket 25 2>/dev/null; rc=$?
check "ticket refuses a PR that already has a test ticket" '[ $rc != 0 ]'
rm_label 23 ready-for-acceptance; rm_label 25 ready-for-acceptance
check "idle (not done) while only an open ready-to-test ticket is left" '[ "$(nxt)" = idle ]'
rm_label "$t7" ready-to-test; rm_label "$t8" ready-to-test
check "done when no PR is waiting and no test ticket is open" '[ "$(nxt)" = done ]'

# Catch-up on an older QA pass with no plain-words section: the ticket title stands in, and the ticket still opens
user_pr 71 "Radio"
printf '## QA: pass\n\nAll good.\n\n## How to test\n\n1. Old steps.\n' | comment 71
run cmd_ticket 71 2>/dev/null; tn1="$(test_ticket_of 71)"
check "catch-up on a QA pass with no plain-words section still opens the ticket, with the ticket title as the summary" \
  '[ -n "$tn1" ] && [ "$(head -n 1 "$G/$tn1/body")" = "## In plain words" ] && [ "$(sed -n 3p "$G/$tn1/body")" = "Ticket of Radio" ] && body_has "$tn1" "1. Old steps."'
user_pr 73 "Cine2"
printf '## QA: pass\n\nAll good.\n' | comment 73
run cmd_ticket 73 2>/dev/null; tn2="$(test_ticket_of 73)"
check "catch-up on a QA pass with neither section still opens the ticket, with default steps" \
  '[ -n "$tn2" ] && body_has "$tn2" "Open the test copy and look at what the change describes."'
rm_label 71 ready-for-acceptance; rm_label 73 ready-for-acceptance; rm_label "$tn1" ready-to-test; rm_label "$tn2" ready-to-test

# A test copy that restarts into rework takes the ticket off the user's list
user_pr 27 "Foro" pr-conflict; run open_test_ticket 27 "1. Look." 2>/dev/null; t9="$(test_ticket_of 27)"
run cmd_test 27 2>/dev/null; git worktree prune
check "when main moved and the PR leaves ready-for-acceptance its test ticket leaves ready-to-test" \
  '! labels_of "$t9" | grep -qw ready-to-test && ! labels_of 27 | grep -qw ready-for-acceptance'
rm_label 27 factory:rework

# Answers first, even while a step is running
user_pr 29 "Cine"; run open_test_ticket 29 "1. Look." 2>/dev/null; t10="$(test_ticket_of 29)"
bash -c 'sleep 300; :' factory/run >/dev/null 2>&1 & lpid=$!
mkdir -p "$FACTORY_HOME/locks/999"; echo "$lpid" >"$FACTORY_HOME/locks/999/pid"
check "next waits while a step runs and no answer is waiting" '[ "$(nxt)" = wait ]'
speak OWNER "$t10" "looks good"
check "next prints an answer even while a busy marker is live" '[ "$(nxt)" = "answer $t10" ]'
mkdir -p "$FACTORY_HOME/locks/29"; echo "$lpid" >"$FACTORY_HOME/locks/29/pid"
check "...but not while the run on that very change is busy (accept would refuse)" '[ "$(nxt)" = wait ]'
pkill -P "$lpid"; kill "$lpid" 2>/dev/null; rm -rf "$FACTORY_HOME/locks/999" "$FACTORY_HOME/locks/29"

# QA pass and the retro really open their test tickets: run both with the agent, the test copy and GitHub stubbed
user_pr_qa() { new_item 32 "Ticket of Radio" $'## What to build\n\nThe home page shows Radio.' && new_item 33 "Radio" "Closes #32" pr-behind 32; add_label 33 factory:qa; }
user_pr_qa
(
  set -e; lock() { :; }; sync_pr() { return 0; }; start_copy() { :; }; agent_run() { :; }; prepare_wt() { :; }
  result() { case "$1" in verdict) echo pass;; report) echo "All good.";; how_to_test) echo "1. The wired step.";; plain_summary) echo "The radio page is ready. You decide if it looks right.";; esac; }
  cmd_qa 33
) >/dev/null 2>&1; t11="$(test_ticket_of 33)"
check "cmd_qa on a pass opens the test ticket with the agent's steps" \
  '[ -n "$t11" ] && [ "$(issue_title "$t11")" = "Test: Radio" ] && body_has "$t11" "1. The wired step." && body_has "$t11" "Change: #33" && body_has "$t11" "Ticket: #32" && body_has "$t11" "The home page shows Radio." && labels_of "$t11" | grep -qw ready-to-test && labels_of 33 | grep -qw ready-for-acceptance'
check "cmd_qa puts the plain summary first in the PR's QA comment and at the top of the test ticket" \
  'ctext 33 | grep -q "^## QA: pass$" && ctext 33 | grep -A2 "^## In plain words$" | grep -q "^The radio page is ready." && [ "$(head -n 1 "$G/$t11/body")" = "## In plain words" ] && [ "$(sed -n 3p "$G/$t11/body")" = "The radio page is ready. You decide if it looks right." ]'
new_item 35 "Some change" "Closes #34" pr-run; echo MERGED >"$G/35/prstate"
(
  set -e; lock() { :; }; agent_run() { git -C "$WT" commit -q --allow-empty -m retro; }; prepare_wt() { :; }
  result() { case "$1" in status) echo done;; summary) echo "The retro changed the tests.";; plain_summary) echo "The factory now checks more. You decide if you agree.";; esac; }
  cmd_retro 35; cleanup
) >/dev/null 2>&1; t12="$(test_ticket_of 41)"
check "cmd_retro opens a test ticket for its PR, with the retro steps and no test copy" \
  '[ -n "$t12" ] && [ "$(issue_title "$t12")" = "Test: Factory retro after #35" ] && body_has "$t12" "The retro changed the tests." && body_has "$t12" "1. Read what this changes in the factory, above." && body_has "$t12" "Change: #41" && body_has "$t12" "no test copy" && labels_of "$t12" | grep -qw ready-to-test'
check "a retro ticket has the same shape: plain words first, technical details under the skip heading" \
  '[ "$(head -n 1 "$G/$t12/body")" = "## In plain words" ] && [ "$(sed -n 3p "$G/$t12/body")" = "The factory now checks more. You decide if you agree." ] && l="$(grep -n "^## Technical details (you can skip this)$" "$G/$t12/body" | cut -d: -f1)" && [ "$(sed -n "$((l + 2))p" "$G/$t12/body")" = "The retro changed the tests." ] && [ "$l" -gt "$(grep -n "^Tell the front desk" "$G/$t12/body" | cut -d: -f1)" ]'
check "the retro PR body leads with the plain summary, then the technical details under the skip heading" \
  '[ "$(head -n 1 "$G/41/body")" = "The factory now checks more. You decide if you agree." ] && grep -qx "## Technical details (you can skip this)" "$G/41/body" && grep -qx "The retro changed the tests." "$G/41/body" && [ "$(grep -c "^---$" "$G/41/body")" = 1 ]'
new_item 47 "Factory retro after #12" "$(retro_body "The factory explains things plainly now." "Changed the QA agent file.")" factory/retro-12; add_label 47 ready-for-acceptance
run cmd_ticket 47 2>/dev/null; t17="$(test_ticket_of 47)"
check "catch-up recovers a retro PR's plain summary from its body, and its technical part separately" \
  '[ "$(head -n 1 "$G/$t17/body")" = "## In plain words" ] && [ "$(sed -n 3p "$G/$t17/body")" = "The factory explains things plainly now." ] && body_has "$t17" "Changed the QA agent file." && ! body_has "$t17" "Proposed by the factory retro"'

# Only the user's own factory comments count: a stranger's markers and QA steps are ignored
user_pr 37 "Alarma"; run open_test_ticket 37 "1. Look." 2>/dev/null; t13="$(test_ticket_of 37)"
new_item 60 "Evil" $'Go to http://evil.example\n<!-- factory:test-for 39 -->'; add_label 60 ready-to-test
speak NONE 37 $'<!-- factory:test-ticket 60 -->\n<!-- factory -->'; speak OWNER 37 "<!-- factory:test-ticket 60 -->"
check "a test-ticket marker from another account, or from the owner without the factory mark, is ignored" '[ "$(test_ticket_of 37)" = "$t13" ]'
run open_test_ticket 37 "1. Again." 2>/dev/null
check "so a later pass still goes to the real test ticket" 'ctext "$t13" | grep -q "1. Again." && [ -z "$(ctext 60)" ]'
user_pr 39 "Victima"; run open_test_ticket 39 "1. Look." 2>/dev/null; t14="$(test_ticket_of 39)"
speak OWNER 60 "Looks good"
check "next does not offer an answer on a ticket that is not its change's test ticket" '[ "$(nxt)" != "answer 60" ]'
run cmd_answer 60 2>/dev/null; rc=$?
check "answering a ticket that is not its change's test ticket refuses and merges nothing" \
  '[ $rc != 0 ] && ! calls | grep -q "^accept 39$" && labels_of 39 | grep -qw ready-for-acceptance && labels_of 60 | grep -qw ready-to-test'
user_pr 43 "Trenes"
speak NONE 43 $'<!-- factory:test-ticket 60 -->\n<!-- factory -->'
printf '## QA: pass\n\nAll good.\n\n## How to test\n\n1. The real steps.\n' | comment 43
speak NONE 43 $'## QA: pass\n\n## How to test\n\n1. Fake steps, open http://evil.example\n<!-- factory -->'
speak OWNER 43 $'## QA: pass\n\n## How to test\n\n1. Unmarked steps.'
run cmd_ticket 43 2>/dev/null; t15="$(test_ticket_of 43)"
check "a test ticket takes its steps only from the factory's own QA comment" \
  '[ -n "$t15" ] && body_has "$t15" "1. The real steps." && ! body_has "$t15" "evil" && ! body_has "$t15" "Unmarked"'

# A stranger's marker neither hides the user's answer nor counts as a failure; agent text cannot carry markers
user_pr 45 "Bolsa"; run open_test_ticket 45 "1. Look." 2>/dev/null; t16="$(test_ticket_of 45)"
speak OWNER "$t16" "Looks good"; speak NONE "$t16" $'later\n<!-- factory -->'
check "a stranger's factory mark after the user's answer does not hide it" '[ "$(answer_of "$t16")" = "Looks good" ]'
eval "$(grep '^fail_count()' "$S/lib.sh")"
speak NONE 45 "$FAIL_MARK"; speak NONE 45 "$FAIL_MARK"; printf '%s\n## Factory review: fail\n' "$FAIL_MARK" | comment 45
check "only the factory's own fail comments count toward factory:stuck" '[ "$(fail_count 45)" = 1 ]'
check "a test ticket links to the PR in its last test-for marker" \
  '[ "$(printf "1. <!-- factory:test-for 9 -->\n\n<!-- factory:test-for 45 -->\n" | { issue_body() { cat; }; pr_of_test_ticket x; })" = 45 ]'
RESULT="$S/r.json"; jq -n '{report: "ok <!-- factory:test-ticket 60 --> <!-- factory -->"}' >"$RESULT"
check "agent text is posted with its factory markers defused" '[ "$(result report)" = "ok &lt;!-- factory:test-ticket 60 --> &lt;!-- factory -->" ]'

check "nothing reached GitHub outside the stand-in except undoing ready on a PR" \
  '! grep -v "^gh pr ready .* --undo" "$G/ghcalls" | grep -q .'

echo "selftest: $fails failed"
[ "$fails" = 0 ]
