# Agent Toolkit Profiles

Synchronize the canonical `agent-toolkit` Paseo agent profiles to one or more connected Paseo hosts.

## How it works

The plugin registers a settings screen under Settings > Plugins > Agent Toolkit Profiles and a global Command Center action.

When the settings screen opens (or when you click Refresh), the server handler fetches the latest `paseo-plugins/agent-profiles/shared/agent-profiles.json` from `https://raw.githubusercontent.com/relzhong/agent-toolkit/main/paseo-plugins/agent-profiles/shared/agent-profiles.json` and validates it against the plugin's Zod schema. If the host is offline or the fetch fails, the plugin falls back automatically to the copy bundled inside `shared/agent-profiles.json`.

For each online host, it reads `agentProfiles` through the Paseo SDK (`config.get`), computes a non-destructive diff against the active template, previews the additions and updates, and writes changes only after you click Sync (`config.patch`).

Two sync modes are supported:

- Safe mode (default): adds missing toolkit roles and updates role `name`, `icon`, and `notes` while preserving each host's existing `provider`, `model`, `modeId`, `thinkingOptionId`, and custom profiles.
- Full mode: also aligns `provider`, `model`, `modeId`, and `thinkingOptionId` to the template defaults while keeping unrelated custom profiles intact.

## Setup

Enable plugins on the target Paseo daemon and ensure the daemon and Paseo app satisfy `requirements.paseo` (`>=0.19.2`). No credentials or background polling timers are required.

## Capabilities and limits

- Makes a single read-only HTTPS GET request to GitHub raw content when the settings screen opens or when Refresh is pressed.
- Reads and patches `agentProfiles` on online Paseo hosts that you explicitly choose to sync.
- Never deletes unrelated custom profiles or modifies hosts automatically in the background.
- Offline hosts are shown as offline and skipped until reconnected.
