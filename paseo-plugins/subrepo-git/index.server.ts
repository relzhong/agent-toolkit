import type { RpcOutput } from "@getpaseo/plugin";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { scanWorkspaceSubrepos } from "./server/scan-repos.ts";
import {
  DEFAULT_SUBREPO_GIT_SETTINGS,
  scanSubreposRpc,
  subrepoGitSettings,
} from "./shared/subrepo-git.ts";

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(subrepoGitSettings);

  server.handle(
    scanSubreposRpc,
    async ({ workspaceId }, { paseo }): Promise<RpcOutput<typeof scanSubreposRpc>> => {
      const workspace = await paseo.workspaces.ref(workspaceId).refresh();
      if (!workspace) {
        return {
          status: "error",
          error: "Workspace not found on this host.",
        };
      }

      const currentSettings = await settings.read();
      const config =
        currentSettings.status === "ready"
          ? currentSettings.values
          : DEFAULT_SUBREPO_GIT_SETTINGS;

      const projectId = workspace.projectId;
      if (!projectId || !config.enabledProjectIds.includes(projectId)) {
        return {
          status: "disabled",
          projectId: projectId ?? null,
        };
      }

      if (!workspace.workspaceDirectory) {
        return {
          status: "error",
          error: "Workspace has no local directory.",
        };
      }

      try {
        const { repos, truncated } = await scanWorkspaceSubrepos(
          workspace.workspaceDirectory,
          {
            maxDepth: config.maxDepth,
            ignoreDirs: config.ignoreDirs,
          },
        );
        return {
          status: "ok",
          projectId,
          rootDirectory: workspace.workspaceDirectory,
          scannedAt: Date.now(),
          repos,
          reposTruncated: truncated,
        };
      } catch (error) {
        return {
          status: "error",
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  );

  return () => {};
}
