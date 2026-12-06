# Agent Toolkit Profiles

Synchronize the canonical `agent-toolkit` Paseo agent profiles from one bundled template to one or more connected Paseo hosts.

## How it works

The plugin bundles `shared/agent-profiles.json` inside the client runtime and registers a settings screen under Settings > Plugins > Agent Toolkit Profiles along with a global Command Center action.

For each online host, it reads `agentProfiles` through the Paseo SDK (`config.get`), computes a non-destructive diff against the bundled template, previews the additions and updates, and writes changes only after you click Sync (`config.patch`).

Two sync modes are supported:

- Safe mode (default): adds missing toolkit roles and updates role `name`, `icon`, and `notes` while preserving each host's existing `provider`, `model`, `modeId`, `thinkingOptionId`, and custom profiles.
- Full mode: also aligns `provider`, `model`, `modeId`, and `thinkingOptionId` to the bundled defaults while keeping unrelated custom profiles intact.

## Setup

Enable plugins on the target Paseo daemon and ensure the daemon and Paseo app satisfy `requirements.paseo` (`>=0.19.2`). No external credentials, network requests, or background daemon subprocesses are required.

## Capabilities and limits

- Reads and patches `agentProfiles` on online Paseo hosts that you explicitly choose to sync.
- Never deletes unrelated custom profiles or modifies hosts automatically in the background.
- Offline hosts are shown as offline and skipped until reconnected.
