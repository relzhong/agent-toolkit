import {
  type PluginHostSummary,
  type PluginSurfaceProps,
  getPaseoClient,
  useHosts,
  usePaseo,
  useRpc,
} from "@getpaseo/plugin/client";
import {
  ScrollView,
  SettingsAction,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSelect,
  useToast,
} from "@getpaseo/plugin/client/ui";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  DEFAULT_AGENT_PROFILES,
  type HostAgentProfile,
  type ProfileSyncPlan,
  type SyncMode,
  planProfileSync,
} from "../shared/profiles";
import { fetchRemoteCatalogRpc } from "../shared/remote-catalog-rpc";

const SYNC_MODE_OPTIONS: readonly { label: string; value: SyncMode }[] = [
  { label: "Safe (keep each host's provider & model)", value: "safe" },
  { label: "Full (align provider, model & mode too)", value: "full" },
];

interface HostSyncTarget {
  serverId: string;
  label: string;
  status: PluginHostSummary["status"];
  isCurrentHost: boolean;
}

function summarizePlan(plan: ProfileSyncPlan): string {
  if (!plan.hasChanges) {
    return `Up to date (${plan.unchangedCount} matched${
      plan.preservedCustomCount > 0 ? `, ${plan.preservedCustomCount} custom kept` : ""
    })`;
  }
  const parts: string[] = [];
  if (plan.addedCount > 0) parts.push(`+${plan.addedCount} add`);
  if (plan.updatedCount > 0) parts.push(`~${plan.updatedCount} update`);
  if (plan.unchangedCount > 0) parts.push(`=${plan.unchangedCount} unchanged`);
  if (plan.preservedCustomCount > 0) {
    parts.push(`${plan.preservedCustomCount} custom kept`);
  }
  return parts.join(" · ");
}

function formatError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function ProfileSyncSettings({ theme, host, layout }: PluginSurfaceProps) {
  const currentClient = usePaseo();
  const configuredHosts = useHosts();
  const fetchLatestCatalog = useRpc(fetchRemoteCatalogRpc);
  const queryClient = useQueryClient();
  const toast = useToast();

  const [mode, setMode] = useState<SyncMode>("safe");
  const [previewHostId, setPreviewHostId] = useState<string>(host.id);
  const [lastBatchSummary, setLastBatchSummary] = useState<string | null>(null);

  const remoteCatalogQuery = useQuery({
    queryKey: ["agent-toolkit-profiles", "remote-catalog"],
    queryFn: () => fetchLatestCatalog({}),
    staleTime: 60_000,
    retry: false,
  });

  const activeProfiles =
    remoteCatalogQuery.data?.ok === true
      ? remoteCatalogQuery.data.profiles
      : DEFAULT_AGENT_PROFILES;

  const isUsingRemote = remoteCatalogQuery.data?.ok === true;

  const targets = useMemo<HostSyncTarget[]>(() => {
    const seen = new Set<string>();
    const list: HostSyncTarget[] = [];

    for (const item of configuredHosts) {
      seen.add(item.serverId);
      list.push({
        serverId: item.serverId,
        label: item.label || item.serverId,
        status: item.status,
        isCurrentHost: item.serverId === host.id,
      });
    }

    if (!seen.has(host.id)) {
      list.unshift({
        serverId: host.id,
        label: host.label || host.id,
        status: "online",
        isCurrentHost: true,
      });
    }

    return list;
  }, [configuredHosts, host.id, host.label]);

  const resolveClient = (serverId: string) =>
    serverId === host.id ? currentClient : getPaseoClient(serverId);

  const hostQueries = useQueries({
    queries: targets.map((target) => ({
      queryKey: ["agent-toolkit-profiles", "config", target.serverId],
      enabled: target.status === "online",
      queryFn: async () => {
        const client = resolveClient(target.serverId);
        const result = await client.config.get();
        return (result.config.agentProfiles ?? []) as HostAgentProfile[];
      },
    })),
  });

  const hostStates = useMemo(
    () =>
      targets.map((target, index) => {
        const query = hostQueries[index];
        const plan =
          query?.data !== undefined
            ? planProfileSync(query.data, activeProfiles, mode)
            : null;
        return {
          target,
          query,
          plan,
        };
      }),
    [targets, hostQueries, activeProfiles, mode],
  );

  const syncHostMutation = useMutation({
    mutationFn: async (serverId: string) => {
      const client = resolveClient(serverId);
      const { config } = await client.config.get();
      const plan = planProfileSync(
        (config.agentProfiles ?? []) as HostAgentProfile[],
        activeProfiles,
        mode,
      );
      if (!plan.hasChanges) {
        return { serverId, plan, applied: false };
      }
      await client.config.patch({ agentProfiles: plan.nextProfiles });
      return { serverId, plan, applied: true };
    },
    onSuccess: async ({ serverId, plan, applied }) => {
      await queryClient.invalidateQueries({
        queryKey: ["agent-toolkit-profiles", "config", serverId],
      });
      const targetLabel =
        targets.find((item) => item.serverId === serverId)?.label ?? serverId;
      toast.show(
        applied
          ? `Synced ${targetLabel}: +${plan.addedCount} added, ~${plan.updatedCount} updated`
          : `${targetLabel} is already up to date`,
        { variant: "success" },
      );
    },
    onError: (error) => {
      toast.error(`Profile sync failed: ${formatError(error)}`);
    },
  });

  const syncAllMutation = useMutation({
    mutationFn: async () => {
      const online = targets.filter((target) => target.status === "online");
      const results: { label: string; ok: boolean; detail: string }[] = [];

      for (const target of online) {
        try {
          const client = resolveClient(target.serverId);
          const { config } = await client.config.get();
          const plan = planProfileSync(
            (config.agentProfiles ?? []) as HostAgentProfile[],
            activeProfiles,
            mode,
          );
          if (!plan.hasChanges) {
            results.push({ label: target.label, ok: true, detail: "up to date" });
            continue;
          }
          await client.config.patch({ agentProfiles: plan.nextProfiles });
          results.push({
            label: target.label,
            ok: true,
            detail: `+${plan.addedCount} / ~${plan.updatedCount}`,
          });
        } catch (error) {
          results.push({
            label: target.label,
            ok: false,
            detail: formatError(error),
          });
        }
      }

      return results;
    },
    onSuccess: async (results) => {
      await queryClient.invalidateQueries({
        queryKey: ["agent-toolkit-profiles", "config"],
      });
      const failed = results.filter((item) => !item.ok);
      const summary = results
        .map((item) => `${item.label}: ${item.ok ? item.detail : `error (${item.detail})`}`)
        .join(" | ");
      setLastBatchSummary(summary || "No online hosts found.");

      if (failed.length > 0) {
        toast.error(
          `Synced ${results.length - failed.length}/${results.length} hosts; ${failed.length} failed.`,
        );
      } else {
        toast.show(`Synced ${results.length} online host(s).`, { variant: "success" });
      }
    },
    onError: (error) => {
      toast.error(`Batch sync failed: ${formatError(error)}`);
    },
  });

  const previewOptions = useMemo(
    () =>
      targets.map((target) => ({
        label: `${target.label} (${target.status})`,
        value: target.serverId,
      })),
    [targets],
  );

  const selectedState =
    hostStates.find((item) => item.target.serverId === previewHostId) ?? hostStates[0];

  const onlineWithChanges = hostStates.filter(
    (item) => item.target.status === "online" && item.plan?.hasChanges,
  ).length;
  const onlineCount = targets.filter((target) => target.status === "online").length;
  const busy = syncHostMutation.isPending || syncAllMutation.isPending;

  const sourceHint = remoteCatalogQuery.isFetching
    ? "Checking GitHub main for latest agent-profiles.json..."
    : isUsingRemote && remoteCatalogQuery.data?.ok
      ? `Using GitHub main (${activeProfiles.length} profiles · fetched at ${formatTime(remoteCatalogQuery.data.fetchedAt)}). Unrelated custom profiles on each host are preserved.`
      : remoteCatalogQuery.data && !remoteCatalogQuery.data.ok
        ? `Using bundled fallback (${activeProfiles.length} profiles). Remote check failed: ${remoteCatalogQuery.data.error}`
        : remoteCatalogQuery.isError
          ? `Using bundled fallback (${activeProfiles.length} profiles). Remote check failed: ${formatError(remoteCatalogQuery.error)}`
          : `Using bundled fallback (${activeProfiles.length} profiles).`;

  const handleRefreshRemote = async () => {
    const result = await remoteCatalogQuery.refetch();
    if (result.data?.ok) {
      toast.show(`Loaded ${result.data.profiles.length} profile(s) from GitHub main.`, {
        variant: "success",
      });
    } else {
      const reason =
        result.data && !result.data.ok
          ? result.data.error
          : result.error
            ? formatError(result.error)
            : "Unknown error";
      toast.error(`Using bundled fallback: ${reason}`);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.surface0 }}
      contentContainerStyle={{ padding: layout.compact ? 12 : 20, gap: 16 }}
    >
      <SettingsSection title="Template Source">
        <SettingsCard>
          <SettingsAction
            label={isUsingRemote ? "GitHub main (latest)" : "Bundled template (fallback)"}
            hint={sourceHint}
            actionLabel={remoteCatalogQuery.isFetching ? "Checking..." : "Refresh"}
            onPress={() => {
              void handleRefreshRemote();
            }}
            disabled={busy || remoteCatalogQuery.isFetching}
          />
          <SettingsSelect
            label="Sync mode"
            hint={
              mode === "safe"
                ? "Adds missing roles and updates notes/icons while keeping each host's existing provider, model, mode, and thinking settings."
                : "Adds missing roles and aligns provider, model, mode, thinking, icon, and notes to the toolkit defaults."
            }
            value={mode}
            options={SYNC_MODE_OPTIONS}
            onValueChange={(value: SyncMode) => setMode(value)}
            disabled={busy}
          />
          <SettingsAction
            label="Sync all online hosts"
            hint={
              onlineCount === 0
                ? "No online hosts available."
                : `${onlineCount} online host(s), ${onlineWithChanges} with pending changes.`
            }
            actionLabel={syncAllMutation.isPending ? "Syncing..." : "Sync All"}
            onPress={() => syncAllMutation.mutate()}
            disabled={busy || onlineCount === 0}
          />
          {lastBatchSummary ? (
            <SettingsRow label="Last batch result" hint={lastBatchSummary} />
          ) : null}
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Connected Hosts">
        <SettingsCard>
          {hostStates.map(({ target, query, plan }) => {
            const isOnline = target.status === "online";
            let hint = `Status: ${target.status}`;
            let errorText: string | null = null;

            if (!isOnline) {
              hint = `Offline (${target.status}) — bring host online to inspect or sync.`;
            } else if (query?.isPending) {
              hint = "Loading host agentProfiles...";
            } else if (query?.isError) {
              errorText = formatError(query.error);
              hint = "Failed to read host config.";
            } else if (plan) {
              hint = summarizePlan(plan);
            }

            return (
              <SettingsAction
                key={target.serverId}
                label={target.isCurrentHost ? `${target.label} (current)` : target.label}
                hint={hint}
                error={errorText}
                actionLabel={
                  syncHostMutation.isPending && syncHostMutation.variables === target.serverId
                    ? "Syncing..."
                    : plan?.hasChanges
                      ? "Sync"
                      : "Up to date"
                }
                onPress={() => syncHostMutation.mutate(target.serverId)}
                disabled={busy || !isOnline || !plan?.hasChanges}
              />
            );
          })}
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Diff Preview">
        <SettingsCard>
          {previewOptions.length > 1 ? (
            <SettingsSelect
              label="Inspect host"
              value={selectedState?.target.serverId ?? host.id}
              options={previewOptions}
              onValueChange={setPreviewHostId}
            />
          ) : null}

          {selectedState?.plan ? (
            <View style={{ paddingHorizontal: 12, paddingVertical: 8, gap: 10 }}>
              {selectedState.plan.entries.map((entry) => {
                const statusLabel =
                  entry.kind === "add"
                    ? "ADD"
                    : entry.kind === "update"
                      ? `UPDATE (${entry.changedFields.join(", ")})`
                      : "OK";
                const statusColor =
                  entry.kind === "add"
                    ? theme.colors.accent
                    : entry.kind === "update"
                      ? theme.colors.statusWarning
                      : theme.colors.foregroundMuted;

                return (
                  <View key={entry.name} style={{ gap: 2 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          color: theme.colors.foreground,
                          fontWeight: "600",
                          flexShrink: 1,
                        }}
                      >
                        {entry.name}
                      </Text>
                      <Text style={{ color: statusColor, fontSize: 12 }}>{statusLabel}</Text>
                    </View>
                    <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>
                      {entry.targetProvider}
                      {entry.targetModel ? ` / ${entry.targetModel}` : ""}
                      {entry.matchedBy ? ` · matched by ${entry.matchedBy}` : ""}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <SettingsRow
              label="No preview available"
              hint={
                selectedState?.target.status !== "online"
                  ? "Selected host is not online."
                  : selectedState?.query?.isError
                    ? formatError(selectedState.query.error)
                    : "Loading profiles..."
              }
            />
          )}
        </SettingsCard>
      </SettingsSection>
    </ScrollView>
  );
}
