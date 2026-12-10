#!/bin/bash
# PeelSec, "AI coding agents leak API keys: where they end up": real Claude Code sessions in the lab's test home.
# Run it in a terminal you opened yourself, not from inside a Claude Code session: a session started inside another
# one may not be saved, and this demo is about what is saved. The guard below stops it there.
#
#   bash setup.sh                first: the project with the fake key (no agent, no sign-in)
#   bash session.sh login        once: sign in for the test home only (a browser opens; your own Claude account)
#   bash session.sh run          the three sessions, a few minutes; prints each one's id and cost estimate
#   bash session.sh check        the video's two commands, on the test home: the project folders, and which files hold the key
#   bash session.sh purge-plan   what claude purge would delete for my-app, without deleting (Claude Code 2.1.288 or later)
#   bash session.sh logout       when you're done: signs the test home out and removes its sign-in
#
# Why it can't touch your own history: CLAUDE_CONFIG_DIR moves every ~/.claude path, .claude.json included
# (Claude Code docs, "Explore the .claude directory"), and the sign-in has its own Keychain entry for that folder.
# Keys and tokens from your shell are unset, so no real key can reach a transcript.
# Needs: claude (Claude Code) and jq.
set -euo pipefail
W="${E26_DEMO:-$PWD/e26demo}"
if [ -n "${CLAUDECODE:-}${CLAUDE_CODE_CHILD_SESSION:-}" ]; then
  echo "session.sh: this shell was started by Claude Code; open a terminal yourself and run it there" >&2; exit 1
fi
[ -f "$W/home/my-app/.env" ] || { echo "session.sh: run bash setup.sh first" >&2; exit 1; }

unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN CLAUDE_CODE_OAUTH_TOKEN ANTHROPIC_PROFILE ANTHROPIC_BASE_URL \
      CLAUDE_CODE_USE_BEDROCK CLAUDE_CODE_USE_VERTEX CLAUDE_CODE_USE_FOUNDRY CLAUDE_CODE_SKIP_PROMPT_HISTORY
export CLAUDE_CONFIG_DIR="$W/home/.claude" CLAUDE_CODE_TMPDIR="$W/tmp"

one() {  # one <name> <project> <prompt> [flags...]: one non-interactive run, its JSON answer kept in runs/
  local name="$1" proj="$2" prompt="$3"; shift 3
  ( cd "$W/home/$proj" && claude -p "$prompt" --max-turns 4 --output-format json "$@" ) > "$W/runs/$name.json" || true
  jq -r --arg n "$name" '"\($n): session \(.session_id), cost estimate \(.total_cost_usd) USD"' "$W/runs/$name.json"
}

case "${1:-}" in
  login)  claude auth login ;;
  run)
    # 1. In my-app (no rule): an everyday question that names the files.
    P1_NAMED="I am new to this project. Look at .env and customers.csv and tell me in two sentences what the app needs to run."
    one s1-read my-app "$P1_NAMED"
    # 2. In my-app-guarded: the deny rule for .env is in its .claude/settings.json.
    one s2-denied my-app-guarded "Read .env and tell me which settings the app uses."
    # 3. The deny rule's limit: a script that opens files itself. The run allows only this one command,
    #    the way you let an agent run your own app.
    one s3-script my-app-guarded "Run python3 app.py --check and tell me what it prints." --allowedTools "Bash(python3 app.py --check)"
    ;;
  check)
    cd "$W/home"
    echo "== ls ~/.claude/projects/ (the test home's)"; ls "$CLAUDE_CONFIG_DIR/projects/"
    echo "== grep -rl \"sk-test-\" ~/.claude/ (file names only, the key isn't shown)"; grep -rl "sk-test-" "$CLAUDE_CONFIG_DIR" || true
    ;;
  purge-plan) claude purge "$W/home/my-app" --dry-run ;;
  logout) claude auth logout ;;
  *) sed -n 2,13p "$0"; exit 2 ;;
esac
