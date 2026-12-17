# Subrepo Git

Inspect nested Git repositories inside a non-Git monorepo workspace directly from Paseo's Explorer panel.

## How it works

Subrepo Git registers a read-only Explorer panel ("Subrepos") and a host-scoped settings screen under Settings > Plugins > Subrepo Git.

The plugin is strictly opt-in per project:

- Projects must be enabled in Settings > Plugins > Subrepo Git or via the one-click Enable button inside the panel.
- Disabled projects trigger zero directory scans and zero Git subprocesses.
- Enabled projects scan subdirectories up to the configured depth (default 2) for `.git` directories or worktree/submodule `.git` files, skipping common build and dependency folders (`node_modules`, `dist`, `build`, `target`, `.venv`, etc.).
- Each discovered sub-repository is inspected with `git --no-optional-locks status --porcelain=v2 --branch -z` using bounded concurrency (5) and a 5-second per-repo timeout so scans do not contend for Git index locks with running agents.
- Refresh is manual-only (initial panel open plus the Refresh button) with no background polling timers.

## Setup

Enable plugins on the target Paseo daemon and ensure the daemon and Paseo app satisfy `requirements.paseo` (`>=0.20.3`). No external network access or credentials are used.

## Capabilities and limits

- Read-only view of each sub-repository's branch, ahead/behind counts, changed file counts, and expandable changed file list (`M`, `A`, `D`, `R`, `?`, `U`).
- Does not render diffs, stage files, commit, or run write Git operations.
- Caps discovery at 100 sub-repositories and displays up to 200 changed files per sub-repository.
