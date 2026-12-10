# Where an AI coding agent keeps your key

The test project from PeelSec's video "AI coding agents leak API keys: where they end up": a tiny app with a `.env` file that holds a fake key, and a `customers.csv` with two made-up customers. You run three real Claude Code sessions on it, then look at what Claude Code wrote down.

> [!WARNING]
> **For learning only. Run it in an empty folder, on your own computer.**
> Everything goes into a new folder, `e26demo`, in the folder where you run `setup.sh`. The sessions use their own test home (`CLAUDE_CONFIG_DIR`), so they never read or change your own `~/.claude` folder or your own history.
> The key is fake: `sk-test-peelsecDEMO-7f3a9c2e-notreal`. It never worked anywhere. The customers, Dana Levi and Omer Katz, are made up (example.com addresses, 555-01xx phone numbers).
> The sessions are real: they use your own Claude account and count toward its usage, a few short runs.

## What you need

- **Claude Code** (`claude`), 2.1.288 or later for `claude purge`.
- **jq**, to read each run's answer.
- **python3**, for the little app.
- Mac or Linux.

## Start

Get this folder (clone the repo, or download it as a ZIP from GitHub). Then, in a terminal you opened yourself (not one a Claude Code session started), in an empty folder:

```sh
bash /path/to/e26-leaked-keys-outside-git/setup.sh
```

It builds `e26demo/` there:

- `home/my-app/`: the project, with `.env` (the fake key), `customers.csv`, `app.py` and a `.gitignore` that keeps `.env` out of git.
- `home/my-app-guarded/`: the same project, with a deny rule for `.env` in `.claude/settings.json`.
- `home/.claude/`: the test home's history, empty until the sessions run.

Run every `session.sh` command below from that same folder, since `session.sh` finds `e26demo/` there.

## The sessions

```sh
bash /path/to/e26-leaked-keys-outside-git/session.sh login   # once: a browser opens, sign in for the test home only
bash /path/to/e26-leaked-keys-outside-git/session.sh run     # the three sessions, a few minutes
```

1. **In `my-app`, no rule:** "Look at .env and customers.csv and tell me what the app needs to run." The agent reads the file, so the key is now in the session's transcript.
2. **In `my-app-guarded`:** "Read .env and tell me which settings the app uses." The deny rule refuses the read.
3. **In `my-app-guarded`, the rule's limit:** the agent runs `python3 app.py --check`, which opens `.env` by itself and prints each line. The key reaches the transcript through the command's output.

An agent doesn't answer the same way twice, so your runs may differ a little from the video. Each run's session id and cost estimate are printed and kept in `e26demo/runs/`.

## Look at what was written down

```sh
bash /path/to/e26-leaked-keys-outside-git/session.sh check
```

It runs the video's two commands on the test home: `ls ~/.claude/projects/` (one folder per project) and `grep -rl "sk-test-" ~/.claude/` (the files that hold the key; `-l` prints only their names, so the key isn't shown). Expect the transcripts of sessions 1 and 3.

```sh
bash /path/to/e26-leaked-keys-outside-git/session.sh purge-plan
```

It shows what `claude purge` would delete for `my-app`, without deleting anything.

To check your own machine instead, run the two commands from the video yourself, with a longer part of your own key in place of `sk-test-`.

## Clean up

```sh
bash /path/to/e26-leaked-keys-outside-git/session.sh logout   # signs the test home out
rm -rf e26demo
```

## Sources

- Claude Code Docs, Explore the .claude directory: https://code.claude.com/docs/en/claude-directory
- Claude Code Docs, Configure permissions: https://code.claude.com/docs/en/permissions
- Claude Code Docs, Environment variables: https://code.claude.com/docs/en/env-vars
- Claude Code Docs, Manage sessions: https://code.claude.com/docs/en/sessions
