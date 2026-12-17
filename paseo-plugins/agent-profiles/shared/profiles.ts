import { z } from "zod";
import rawTemplate from "./agent-profiles.json" with { type: "json" };

export const AgentProfileTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  icon: z.string().optional(),
  color: z.string().optional(),
  provider: z.string().min(1),
  model: z.string().optional(),
  modeId: z.string().optional(),
  thinkingOptionId: z.string().optional(),
  systemPrompt: z.string().optional(),
  notes: z.string().optional(),
});

export const AgentProfileCatalogSchema = z.object({
  schemaVersion: z.number().int().positive(),
  description: z.string().optional(),
  agentProfiles: z.array(AgentProfileTemplateSchema).min(1),
});

export type AgentProfileTemplate = z.infer<typeof AgentProfileTemplateSchema>;

export interface HostAgentProfile {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  provider: string;
  model?: string;
  modeId?: string;
  thinkingOptionId?: string;
  featureValues?: Record<string, unknown>;
  options?: Record<string, unknown>;
  systemPrompt?: string;
  notes?: string;
  [key: string]: unknown;
}

export type SyncMode = "safe" | "full";

export interface ProfileDiffEntry {
  kind: "add" | "update" | "unchanged";
  name: string;
  matchedBy?: "id" | "name";
  changedFields: string[];
  targetProvider: string;
  targetModel?: string;
}

export interface ProfileSyncPlan {
  mode: SyncMode;
  nextProfiles: HostAgentProfile[];
  entries: ProfileDiffEntry[];
  addedCount: number;
  updatedCount: number;
  unchangedCount: number;
  preservedCustomCount: number;
  hasChanges: boolean;
}

const parsedCatalog = AgentProfileCatalogSchema.parse(rawTemplate);

export const DEFAULT_AGENT_PROFILES: readonly AgentProfileTemplate[] =
  parsedCatalog.agentProfiles;

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function planProfileSync(
  currentProfiles: readonly HostAgentProfile[] | undefined,
  templateProfiles: readonly AgentProfileTemplate[],
  mode: SyncMode,
): ProfileSyncPlan {
  const existing = (currentProfiles ?? []).map((profile) => ({ ...profile }));
  const matchedExistingIndexes = new Set<number>();
  const entries: ProfileDiffEntry[] = [];
  const additions: HostAgentProfile[] = [];

  for (const template of templateProfiles) {
    let matchIndex = existing.findIndex(
      (profile, index) => !matchedExistingIndexes.has(index) && profile.id === template.id,
    );
    let matchedBy: "id" | "name" | undefined = matchIndex >= 0 ? "id" : undefined;

    if (matchIndex < 0) {
      const targetName = normalizeName(template.name);
      matchIndex = existing.findIndex(
        (profile, index) =>
          !matchedExistingIndexes.has(index) && normalizeName(profile.name) === targetName,
      );
      if (matchIndex >= 0) {
        matchedBy = "name";
      }
    }

    if (matchIndex < 0) {
      const created: HostAgentProfile = { ...template };
      additions.push(created);
      entries.push({
        kind: "add",
        name: template.name,
        changedFields: ["new profile"],
        targetProvider: template.provider,
        targetModel: template.model,
      });
      continue;
    }

    matchedExistingIndexes.add(matchIndex);
    const current = existing[matchIndex];
    const next: HostAgentProfile = { ...current };
    const changedFields: string[] = [];

    const syncField = <K extends keyof AgentProfileTemplate>(field: K) => {
      const desired = template[field];
      if (desired === undefined) return;
      if (current[field] !== desired) {
        next[field] = desired;
        changedFields.push(String(field));
      }
    };

    syncField("name");
    syncField("icon");
    syncField("notes");

    if (mode === "full") {
      syncField("provider");
      syncField("model");
      syncField("modeId");
      syncField("thinkingOptionId");
      syncField("systemPrompt");
      syncField("color");
    }

    existing[matchIndex] = next;
    entries.push({
      kind: changedFields.length > 0 ? "update" : "unchanged",
      name: next.name,
      matchedBy,
      changedFields,
      targetProvider: next.provider,
      targetModel: next.model,
    });
  }

  const nextProfiles = [...existing, ...additions];
  const addedCount = entries.filter((entry) => entry.kind === "add").length;
  const updatedCount = entries.filter((entry) => entry.kind === "update").length;
  const unchangedCount = entries.filter((entry) => entry.kind === "unchanged").length;
  const preservedCustomCount = Math.max(0, existing.length - matchedExistingIndexes.size);

  return {
    mode,
    nextProfiles,
    entries,
    addedCount,
    updatedCount,
    unchangedCount,
    preservedCustomCount,
    hasChanges: addedCount > 0 || updatedCount > 0,
  };
}
