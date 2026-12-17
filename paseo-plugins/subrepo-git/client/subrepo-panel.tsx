import {
  type PluginWorkspacePanelProps,
  useRpc,
  useSettings,
  useWorkspace,
} from "@getpaseo/plugin/client";
import { FlatList, Icon, useToast } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { Pressable, type PressableStateCallbackType, Text, View } from "react-native";
import {
  DEFAULT_SUBREPO_GIT_SETTINGS,
  type FileChangeCode,
  type SubrepoStatus,
  scanSubreposRpc,
  subrepoGitSettings,
} from "../shared/subrepo-git.ts";
import { type TreeRow, buildFlattenedSubrepoTree } from "../shared/tree.ts";

// Mirrors Paseo's native `packages/app/src/components/tree-primitives.tsx` geometry.
const TREE_INDENT_PER_LEVEL = 16;
const TREE_BASE_PADDING_LEFT = 12;
const TREE_ROW_PADDING_VERTICAL = 6;
const TREE_ROW_PADDING_RIGHT = 8;
const TREE_ICON_SIZE = 16;
const TREE_ICON_LABEL_GAP = 8;
const INDENT_GUIDE_WIDTH = 1;

function treeRowPaddingLeft(depth: number): number {
  return TREE_BASE_PADDING_LEFT + depth * TREE_INDENT_PER_LEVEL;
}

function treeIndentGuideOffsets(depth: number): number[] {
  const chevronCenter = (TREE_ICON_SIZE - INDENT_GUIDE_WIDTH) / 2;
  return Array.from({ length: depth }, (_, level) => treeRowPaddingLeft(level) + chevronCenter);
}

function TreeIndentGuides({ depth, color }: { depth: number; color: string }) {
  if (depth <= 0) return null;
  return (
    <>
      {treeIndentGuideOffsets(depth).map((left) => (
        <View
          key={left}
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left,
            width: INDENT_GUIDE_WIDTH,
            backgroundColor: color,
          }}
        />
      ))}
    </>
  );
}

function TreeChevron({ expanded, color }: { expanded: boolean; color: string }) {
  return (
    <View
      style={{
        width: TREE_ICON_SIZE,
        height: TREE_ICON_SIZE,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        transform: expanded ? [{ rotate: "90deg" }] : [],
      }}
    >
      <Icon name="ChevronRight" size={TREE_ICON_SIZE} color={color} />
    </View>
  );
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

interface StatusBadgeStyle {
  textColor: string;
  backgroundColor: string;
  borderColor?: string;
}

function fileBadgeStyle(
  code: FileChangeCode,
  colors: PluginWorkspacePanelProps["theme"]["colors"],
): StatusBadgeStyle {
  switch (code) {
    case "A":
      return { textColor: colors.statusSuccess, backgroundColor: "transparent" };
    case "M":
      return { textColor: colors.statusWarning, backgroundColor: "transparent" };
    case "R":
      return { textColor: colors.accent, backgroundColor: "transparent" };
    case "D":
      return { textColor: colors.statusDanger, backgroundColor: "transparent" };
    case "U":
      return {
        textColor: colors.accentForeground,
        backgroundColor: colors.statusDanger,
      };
    case "?":
      return {
        textColor: colors.foregroundMuted,
        backgroundColor: colors.surface1,
        borderColor: colors.border,
      };
  }
}

function RepoChangeBadges({
  repo,
  colors,
  fontSize,
}: {
  repo: SubrepoStatus;
  colors: PluginWorkspacePanelProps["theme"]["colors"];
  fontSize: number;
}) {
  if (repo.error) {
    return (
      <Text style={{ color: colors.statusDanger, fontSize, fontWeight: "600" }}>err</Text>
    );
  }
  if (repo.totalChanges === 0) {
    return (
      <Text style={{ color: colors.foregroundMuted, opacity: 0.6, fontSize }}>clean</Text>
    );
  }

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      {repo.conflictedCount > 0 ? (
        <View
          style={{
            paddingHorizontal: 4,
            paddingVertical: 1,
            borderRadius: 3,
            backgroundColor: colors.statusDanger,
          }}
        >
          <Text
            style={{
              color: colors.accentForeground,
              fontSize: fontSize - 1,
              fontWeight: "700",
            }}
          >
            U{repo.conflictedCount}
          </Text>
        </View>
      ) : null}
      {repo.stagedCount > 0 ? (
        <Text style={{ color: colors.statusSuccess, fontSize, fontWeight: "500" }}>
          S{repo.stagedCount}
        </Text>
      ) : null}
      {repo.unstagedCount > 0 ? (
        <Text style={{ color: colors.statusWarning, fontSize, fontWeight: "500" }}>
          M{repo.unstagedCount}
        </Text>
      ) : null}
      {repo.untrackedCount > 0 ? (
        <Text style={{ color: colors.foregroundMuted, fontSize, fontWeight: "400" }}>
          ?{repo.untrackedCount}
        </Text>
      ) : null}
    </View>
  );
}

type HoverPressableState = PressableStateCallbackType & { hovered?: boolean };

export function SubrepoPanel({ workspaceId, theme, layout }: PluginWorkspacePanelProps) {
  const workspace = useWorkspace(workspaceId, (ws) =>
    ws
      ? {
          projectId: ws.projectId,
          projectDisplayName: ws.projectDisplayName,
          directory: ws.directory,
        }
      : null,
  );
  const settings = useSettings(subrepoGitSettings);
  const scanSubrepos = useRpc(scanSubreposRpc);
  const toast = useToast();

  const [changedOnly, setChangedOnly] = useState(false);
  const [collapsedDirs, setCollapsedDirs] = useState<ReadonlySet<string>>(() => new Set());
  const [expandedRepos, setExpandedRepos] = useState<ReadonlySet<string>>(() => new Set());
  const [collapsedFileDirs, setCollapsedFileDirs] = useState<ReadonlySet<string>>(() => new Set());
  const [toggling, setToggling] = useState(false);

  // Follow Paseo global Settings > Appearance > Interface / Code font sizes when provided.
  const baseFont = theme.fontSize?.base ?? 14;
  const smFont = theme.fontSize?.sm ?? 12;
  const codeFont = theme.fontSize?.code ?? 12;

  const settingsValues =
    settings.status === "ready" ? settings.values : DEFAULT_SUBREPO_GIT_SETTINGS;

  const isEnabled = Boolean(
    workspace?.projectId && settingsValues.enabledProjectIds.includes(workspace.projectId),
  );

  // Manual refresh only: zero polling, zero focus/reconnect background scans.
  const scanQuery = useQuery({
    queryKey: ["subrepo-git", "scan", workspaceId, workspace?.projectId ?? "none"],
    enabled: settings.status === "ready" && isEnabled,
    queryFn: () => scanSubrepos({ workspaceId }),
    staleTime: Number.POSITIVE_INFINITY,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

  const handleToggleProject = async (enable: boolean) => {
    if (!workspace?.projectId || settings.status !== "ready" || toggling) return;
    setToggling(true);
    try {
      const nextIds = enable
        ? Array.from(new Set([...settings.values.enabledProjectIds, workspace.projectId]))
        : settings.values.enabledProjectIds.filter((id) => id !== workspace.projectId);
      const saved = await settings.save(
        {
          ...settings.values,
          enabledProjectIds: nextIds,
        },
        settings.revision,
      );
      if (!saved) {
        toast.error(settings.saveError ?? "Failed to update Subrepo Git settings.");
      }
    } finally {
      setToggling(false);
    }
  };

  const repos = scanQuery.data?.status === "ok" ? scanQuery.data.repos : [];
  const changedRepos = useMemo(
    () => repos.filter((repo) => repo.totalChanges > 0 || Boolean(repo.error)),
    [repos],
  );
  const totalFiles = useMemo(
    () => repos.reduce((sum, repo) => sum + repo.totalChanges, 0),
    [repos],
  );
  const visibleRepos = changedOnly ? changedRepos : repos;

  const rows = useMemo(
    () =>
      buildFlattenedSubrepoTree(visibleRepos, {
        collapsedDirs,
        expandedRepos,
        collapsedFileDirs,
      }),
    [visibleRepos, collapsedDirs, expandedRepos, collapsedFileDirs],
  );

  const toggleDir = useCallback((dirPath: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  }, []);

  const toggleRepo = useCallback((relativePath: string) => {
    setExpandedRepos((prev) => {
      const next = new Set(prev);
      if (next.has(relativePath)) next.delete(relativePath);
      else next.add(relativePath);
      return next;
    });
  }, []);

  const toggleFileDir = useCallback((dirKey: string) => {
    setCollapsedFileDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirKey)) next.delete(dirKey);
      else next.add(dirKey);
      return next;
    });
  }, []);

  const anyRepoExpanded = expandedRepos.size > 0;

  const handleToggleExpandAll = () => {
    if (anyRepoExpanded) {
      setExpandedRepos(new Set());
      setCollapsedFileDirs(new Set());
      return;
    }
    setCollapsedDirs(new Set());
    setCollapsedFileDirs(new Set());
    setExpandedRepos(
      new Set(
        visibleRepos
          .filter((repo) => repo.files.length > 0 || Boolean(repo.error))
          .map((repo) => repo.relativePath),
      ),
    );
  };

  const renderRow = useCallback(
    ({ item }: { item: TreeRow }) => {
      const paddingLeft = treeRowPaddingLeft(item.depth);

      if (item.kind === "dir") {
        const hasChanges = item.changedRepoCount > 0;
        const changeCountColor =
          item.conflictedCount > 0
            ? theme.colors.statusDanger
            : item.trackedChangesCount > 0
              ? theme.colors.statusWarning
              : theme.colors.foregroundMuted;

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Folder ${item.displayName}`}
            onPress={() => toggleDir(item.dirPath)}
            style={(state: HoverPressableState) => ({
              position: "relative",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingLeft,
              paddingRight: TREE_ROW_PADDING_RIGHT,
              paddingVertical: TREE_ROW_PADDING_VERTICAL,
              backgroundColor:
                state.hovered || state.pressed ? theme.colors.surface1 : "transparent",
              gap: 8,
            })}
          >
            {(state: HoverPressableState) => (
              <>
                <TreeIndentGuides depth={item.depth} color={theme.colors.border} />
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: TREE_ICON_LABEL_GAP,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <TreeChevron expanded={!item.collapsed} color={theme.colors.foregroundMuted} />
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="middle"
                    style={{
                      color: theme.colors.foreground,
                      opacity: state.hovered || hasChanges ? 1 : 0.78,
                      fontSize: baseFont,
                      fontWeight: "500",
                      flexShrink: 1,
                    }}
                  >
                    {item.displayName}
                  </Text>
                </View>

                {hasChanges ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 }}>
                    <Text
                      style={{
                        color: theme.colors.accent,
                        opacity: 0.8,
                        fontSize: smFont,
                      }}
                    >
                      {item.changedRepoCount}/{item.repoCount}
                    </Text>
                    <Text style={{ color: theme.colors.foregroundMuted, opacity: 0.45, fontSize: smFont }}>
                      ·
                    </Text>
                    <Text
                      style={{
                        color: changeCountColor,
                        fontSize: smFont,
                        fontWeight: item.trackedChangesCount > 0 ? "500" : "400",
                      }}
                    >
                      {item.totalChanges}
                    </Text>
                  </View>
                ) : (
                  <Text
                    style={{
                      color: theme.colors.statusSuccess,
                      opacity: 0.7,
                      fontSize: smFont,
                      flexShrink: 0,
                    }}
                  >
                    {item.repoCount} clean
                  </Text>
                )}
              </>
            )}
          </Pressable>
        );
      }

      if (item.kind === "repo") {
        const { repo } = item;
        const isDirty = repo.totalChanges > 0;
        const hasTrackedChanges =
          repo.stagedCount > 0 || repo.unstagedCount > 0 || repo.conflictedCount > 0;

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${repo.relativePath} on ${repo.branch}`}
            onPress={() => {
              if (item.expandable) toggleRepo(repo.relativePath);
            }}
            style={(state: HoverPressableState) => ({
              position: "relative",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingLeft,
              paddingRight: TREE_ROW_PADDING_RIGHT,
              paddingVertical: TREE_ROW_PADDING_VERTICAL,
              backgroundColor:
                state.hovered || state.pressed ? theme.colors.surface1 : "transparent",
              gap: 8,
            })}
          >
            {(state: HoverPressableState) => (
              <>
                <TreeIndentGuides depth={item.depth} color={theme.colors.border} />
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: TREE_ICON_LABEL_GAP,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  {item.expandable ? (
                    <TreeChevron expanded={item.expanded} color={theme.colors.foregroundMuted} />
                  ) : (
                    <View
                      style={{
                        width: TREE_ICON_SIZE,
                        height: TREE_ICON_SIZE,
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <View
                    style={{
                      width: 14,
                      height: TREE_ICON_SIZE,
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Icon
                      name="FolderGit2"
                      size={14}
                      color={
                        hasTrackedChanges
                          ? theme.colors.foreground
                          : theme.colors.foregroundMuted
                      }
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="middle"
                    style={{
                      color: theme.colors.foreground,
                      opacity: state.hovered || hasTrackedChanges ? 1 : isDirty ? 0.88 : 0.72,
                      fontSize: baseFont,
                      fontWeight: hasTrackedChanges ? "500" : "400",
                      flexShrink: 1,
                    }}
                  >
                    {item.displayName}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    flexShrink: 0,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 3,
                      paddingHorizontal: 6,
                      paddingVertical: 1,
                      borderRadius: 4,
                      backgroundColor: theme.colors.surface1,
                      maxWidth: 132,
                    }}
                  >
                    <Icon
                      name={repo.detached ? "GitCommitHorizontal" : "GitBranch"}
                      size={11}
                      color={repo.detached ? theme.colors.accent : theme.colors.foregroundMuted}
                    />
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={{
                        color: repo.detached
                          ? theme.colors.accent
                          : theme.colors.foregroundMuted,
                        fontSize: smFont,
                      }}
                    >
                      {repo.detached ? repo.branch.replace(/^detached@/, "@") : repo.branch}
                    </Text>
                    {repo.ahead > 0 ? (
                      <Text style={{ color: theme.colors.statusSuccess, fontSize: smFont - 1 }}>
                        ↑{repo.ahead}
                      </Text>
                    ) : null}
                    {repo.behind > 0 ? (
                      <Text style={{ color: theme.colors.statusDanger, fontSize: smFont - 1 }}>
                        ↓{repo.behind}
                      </Text>
                    ) : null}
                  </View>

                  <RepoChangeBadges repo={repo} colors={theme.colors} fontSize={smFont} />
                </View>
              </>
            )}
          </Pressable>
        );
      }

      if (item.kind === "file-dir") {
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Directory ${item.displayName}`}
            onPress={() => toggleFileDir(item.dirPath)}
            style={(state: HoverPressableState) => ({
              position: "relative",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingLeft,
              paddingRight: TREE_ROW_PADDING_RIGHT,
              paddingVertical: TREE_ROW_PADDING_VERTICAL,
              backgroundColor:
                state.hovered || state.pressed ? theme.colors.surface1 : "transparent",
              gap: 8,
            })}
          >
            {(state: HoverPressableState) => (
              <>
                <TreeIndentGuides depth={item.depth} color={theme.colors.border} />
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: TREE_ICON_LABEL_GAP,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <TreeChevron expanded={!item.collapsed} color={theme.colors.foregroundMuted} />
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="middle"
                    style={{
                      color: theme.colors.foreground,
                      opacity: state.hovered ? 1 : 0.76,
                      fontSize: baseFont,
                      flexShrink: 1,
                    }}
                  >
                    {item.displayName}
                  </Text>
                </View>
                <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont }}>
                  {item.fileCount}
                </Text>
              </>
            )}
          </Pressable>
        );
      }

      if (item.kind === "file") {
        const isDirEntry = item.file.path.endsWith("/");
        const isDeleted = item.file.code === "D";
        const isUntracked = item.file.code === "?";
        const badge = fileBadgeStyle(item.file.code, theme.colors);
        return (
          <View
            style={{
              position: "relative",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingLeft,
              paddingRight: TREE_ROW_PADDING_RIGHT,
              paddingVertical: TREE_ROW_PADDING_VERTICAL,
              gap: 8,
            }}
          >
            <TreeIndentGuides depth={item.depth} color={theme.colors.border} />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: TREE_ICON_LABEL_GAP,
                flex: 1,
                minWidth: 0,
              }}
            >
              <View
                style={{
                  width: TREE_ICON_SIZE,
                  height: TREE_ICON_SIZE,
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon
                  name={isDirEntry ? "Folder" : "File"}
                  size={14}
                  color={theme.colors.foregroundMuted}
                />
              </View>
              <Text
                numberOfLines={1}
                ellipsizeMode="middle"
                style={{
                  color: isUntracked ? theme.colors.foregroundMuted : theme.colors.foreground,
                  opacity: isDeleted ? 0.65 : 1,
                  textDecorationLine: isDeleted ? "line-through" : "none",
                  fontSize: baseFont,
                  flexShrink: 1,
                }}
              >
                {item.displayName}
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 }}>
              {item.file.staged && item.file.code !== "A" && !item.file.conflicted ? (
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: theme.colors.statusSuccess,
                  }}
                />
              ) : null}
              <View
                style={{
                  minWidth: 18,
                  paddingHorizontal: 4,
                  paddingVertical: 1,
                  borderRadius: 4,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: badge.backgroundColor,
                  borderWidth: badge.borderColor ? 1 : 0,
                  borderColor: badge.borderColor,
                }}
              >
                <Text
                  style={{
                    color: badge.textColor,
                    fontSize: codeFont,
                    fontWeight: item.file.code === "U" ? "600" : "500",
                  }}
                >
                  {item.file.code}
                </Text>
              </View>
            </View>
          </View>
        );
      }

      return (
        <View
          style={{
            position: "relative",
            paddingLeft,
            paddingRight: TREE_ROW_PADDING_RIGHT,
            paddingVertical: TREE_ROW_PADDING_VERTICAL,
          }}
        >
          <TreeIndentGuides depth={item.depth} color={theme.colors.border} />
          <Text
            style={{
              color:
                item.tone === "danger" ? theme.colors.statusDanger : theme.colors.foregroundMuted,
              fontSize: smFont,
            }}
          >
            {item.text}
          </Text>
        </View>
      );
    },
    [theme.colors, baseFont, smFont, codeFont, toggleDir, toggleRepo, toggleFileDir],
  );

  const keyExtractor = useCallback((item: TreeRow) => item.key, []);
  const pad = layout.compact ? 10 : 12;

  if (!workspace) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.surface0,
          padding: pad,
          justifyContent: "center",
        }}
      >
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont }}>
          Workspace unavailable.
        </Text>
      </View>
    );
  }

  if (settings.status === "loading") {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.surface0,
          padding: pad,
          justifyContent: "center",
        }}
      >
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont }}>
          Loading Subrepo Git settings...
        </Text>
      </View>
    );
  }

  if (!isEnabled) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.surface0,
          padding: 16,
          gap: 12,
          justifyContent: "center",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="GitBranch" size={16} color={theme.colors.foregroundMuted} />
          <Text style={{ color: theme.colors.foreground, fontSize: baseFont, fontWeight: "600" }}>
            Subrepo Git is off
          </Text>
        </View>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont, lineHeight: 18 }}>
          No git scanning runs for {workspace.projectDisplayName} until enabled. Enable only for
          multi-repo directories whose root is not a Git repository.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Enable Subrepo Git for ${workspace.projectDisplayName}`}
          disabled={toggling || settings.status !== "ready"}
          onPress={() => {
            void handleToggleProject(true);
          }}
          style={{
            alignSelf: "flex-start",
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: 6,
            backgroundColor: theme.colors.accent,
            opacity: toggling ? 0.6 : 1,
          }}
        >
          <Text
            style={{
              color: theme.colors.accentForeground,
              fontSize: smFont,
              fontWeight: "600",
            }}
          >
            {toggling ? "Enabling..." : `Enable for ${workspace.projectDisplayName}`}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface0 }}>
      {/* Top toolbar inspired by Paseo's native Git changes header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingLeft: TREE_BASE_PADDING_LEFT,
          paddingRight: TREE_ROW_PADDING_RIGHT,
          paddingVertical: 8,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle changed subrepos filter"
            onPress={() => setChangedOnly((prev) => !prev)}
            style={(state: HoverPressableState) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 6,
              paddingVertical: 3,
              borderRadius: 5,
              backgroundColor:
                state.hovered || changedOnly ? theme.colors.surface1 : "transparent",
            })}
          >
            <Text style={{ color: theme.colors.foreground, fontSize: baseFont, fontWeight: "500" }}>
              {changedOnly ? `Changed (${changedRepos.length})` : `All (${repos.length})`}
            </Text>
            <Icon name="ChevronDown" size={14} color={theme.colors.foregroundMuted} />
          </Pressable>

          {scanQuery.data?.status === "ok" ? (
            <Text
              numberOfLines={1}
              style={{ color: theme.colors.foregroundMuted, fontSize: smFont, flexShrink: 1 }}
            >
              {totalFiles > 0 ? `${totalFiles} file${totalFiles === 1 ? "" : "s"}` : "all clean"}
            </Text>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {changedRepos.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                anyRepoExpanded ? "Collapse all subrepos" : "Expand changed subrepos"
              }
              onPress={handleToggleExpandAll}
              style={(state: HoverPressableState) => ({
                padding: 4,
                borderRadius: 4,
                backgroundColor: state.hovered ? theme.colors.surface1 : "transparent",
              })}
            >
              <Icon
                name={anyRepoExpanded ? "ChevronsDownUp" : "ChevronsUpDown"}
                size={15}
                color={theme.colors.foregroundMuted}
              />
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh subrepo git status"
            disabled={scanQuery.isFetching}
            onPress={() => {
              void scanQuery.refetch();
            }}
            style={(state: HoverPressableState) => ({
              padding: 4,
              borderRadius: 4,
              backgroundColor: state.hovered ? theme.colors.surface1 : "transparent",
              opacity: scanQuery.isFetching ? 0.5 : 1,
            })}
          >
            <Icon name="RefreshCw" size={15} color={theme.colors.foregroundMuted} />
          </Pressable>
        </View>
      </View>

      {scanQuery.isPending ? (
        <View style={{ flex: 1, padding: TREE_BASE_PADDING_LEFT }}>
          <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont }}>
            Scanning sub-repositories...
          </Text>
        </View>
      ) : scanQuery.isError ? (
        <View style={{ flex: 1, padding: TREE_BASE_PADDING_LEFT }}>
          <Text style={{ color: theme.colors.statusDanger, fontSize: smFont }}>
            Scan failed:{" "}
            {scanQuery.error instanceof Error ? scanQuery.error.message : String(scanQuery.error)}
          </Text>
        </View>
      ) : scanQuery.data?.status === "error" ? (
        <View style={{ flex: 1, padding: TREE_BASE_PADDING_LEFT }}>
          <Text style={{ color: theme.colors.statusDanger, fontSize: smFont }}>
            {scanQuery.data.error}
          </Text>
        </View>
      ) : rows.length === 0 ? (
        <View style={{ flex: 1, padding: TREE_BASE_PADDING_LEFT }}>
          <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont }}>
            {changedOnly
              ? "All discovered sub-repositories are clean."
              : `No Git sub-repositories found within depth ${settingsValues.maxDepth}.`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          renderItem={renderRow}
          keyExtractor={keyExtractor}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 32 }}
          ListFooterComponent={
            scanQuery.data?.status === "ok" && scanQuery.data.reposTruncated ? (
              <Text
                style={{
                  color: theme.colors.statusWarning,
                  fontSize: smFont,
                  paddingHorizontal: TREE_BASE_PADDING_LEFT,
                  paddingTop: 8,
                }}
              >
                Sub-repository scan reached limit (100 repos). Narrow maxDepth or add ignoreDirs in
                Settings.
              </Text>
            ) : null
          }
        />
      )}

      {/* Footer status */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: TREE_BASE_PADDING_LEFT,
          paddingVertical: 6,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
        }}
      >
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont - 1 }}>
          {scanQuery.isFetching
            ? "Refreshing..."
            : scanQuery.data?.status === "ok"
              ? `Manual refresh · ${formatTime(scanQuery.data.scannedAt)}`
              : "Manual refresh"}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Disable Subrepo Git for ${workspace.projectDisplayName}`}
          disabled={toggling}
          onPress={() => {
            void handleToggleProject(false);
          }}
        >
          <Text style={{ color: theme.colors.foregroundMuted, fontSize: smFont - 1 }}>Disable</Text>
        </Pressable>
      </View>
    </View>
  );
}
