import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_AGENT_PROFILES,
  type HostAgentProfile,
  planProfileSync,
} from "./profiles.ts";

test("bundled catalog parses cleanly and includes Triage Review", () => {
  assert.equal(DEFAULT_AGENT_PROFILES.length, 8);
  assert.ok(DEFAULT_AGENT_PROFILES.some((profile) => profile.name === "Triage Review"));
});

test("safe mode updates notes/icon, preserves host model/provider, adds missing, and keeps custom profiles", () => {
  const existing: HostAgentProfile[] = [
    {
      id: "custom-local-id-lead",
      name: "Lead",
      icon: "old-icon",
      provider: "claude",
      model: "claude-opus-custom",
      modeId: "custom-mode",
      thinkingOptionId: "low",
      notes: "Outdated lead notes",
    },
    {
      id: "my-extra-profile",
      name: "My Custom Helper",
      provider: "codex",
      model: "gpt-custom",
      notes: "Keep me untouched",
    },
  ];

  const plan = planProfileSync(existing, DEFAULT_AGENT_PROFILES, "safe");
  assert.equal(plan.hasChanges, true);
  assert.equal(plan.updatedCount, 1);
  assert.equal(plan.addedCount, 7);
  assert.equal(plan.preservedCustomCount, 1);
  assert.equal(plan.nextProfiles.length, 9);

  const syncedLead = plan.nextProfiles.find((profile) => profile.name === "Lead");
  assert.ok(syncedLead);
  assert.equal(syncedLead.id, "custom-local-id-lead");
  assert.equal(syncedLead.provider, "claude");
  assert.equal(syncedLead.model, "claude-opus-custom");
  assert.equal(syncedLead.modeId, "custom-mode");
  assert.equal(syncedLead.icon, "brain");
  assert.ok(syncedLead.notes?.includes("one sequential Implementation writer by default"));

  const custom = plan.nextProfiles.find((profile) => profile.id === "my-extra-profile");
  assert.deepEqual(custom, existing[1]);

  // Second run in safe mode is idempotent
  const second = planProfileSync(plan.nextProfiles, DEFAULT_AGENT_PROFILES, "safe");
  assert.equal(second.hasChanges, false);
  assert.equal(second.unchangedCount, 8);
  assert.equal(second.preservedCustomCount, 1);
});

test("full mode aligns provider, model, mode, and thinking while keeping existing id", () => {
  const existing: HostAgentProfile[] = [
    {
      id: "host-specific-lead-id",
      name: "Lead",
      provider: "claude",
      model: "claude-old",
      modeId: "old-mode",
      thinkingOptionId: "low",
      notes: "Old notes",
    },
  ];

  const plan = planProfileSync(existing, DEFAULT_AGENT_PROFILES, "full");
  const syncedLead = plan.nextProfiles.find((profile) => profile.name === "Lead");
  assert.ok(syncedLead);
  assert.equal(syncedLead.id, "host-specific-lead-id");
  assert.equal(syncedLead.provider, "antigravity");
  assert.equal(syncedLead.model, "gemini-4-neon");
  assert.equal(syncedLead.modeId, "full-access");
  assert.equal(syncedLead.thinkingOptionId, "high");
});
