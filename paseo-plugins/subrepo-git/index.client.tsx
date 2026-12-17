import type { PluginClientContext } from "@getpaseo/plugin/client";
import { SubrepoGitSettingsScreen } from "./client/settings-screen.tsx";
import { SubrepoPanel } from "./client/subrepo-panel.tsx";

const PANEL_ID = "subrepo-git";
const SETTINGS_ID = "subrepo-git-settings";

export default function contribute(client: PluginClientContext) {
  const removePanel = client.addWorkspacePanel({
    id: PANEL_ID,
    title: "Subrepos",
    icon: "GitBranch",
    locations: ["explorer"],
    minWidth: 260,
    Component: SubrepoPanel,
  });

  const removeSettings = client.addSettingsScreen({
    id: SETTINGS_ID,
    title: "Subrepo Git",
    icon: "GitBranch",
    Component: SubrepoGitSettingsScreen,
  });

  const removeOpenPanelCommand = client.addCommandCenterItem({
    id: "open-subrepo-git-panel",
    title: "Open Subrepo Git Explorer",
    icon: "GitBranch",
    context: "workspace",
    keywords: ["git", "subrepo", "monorepo", "branch", "changes"],
    onSelect({ workspaceLayout }) {
      workspaceLayout.open({ panelId: PANEL_ID }, { placement: { type: "explorer" } });
    },
  });

  const removeSettingsCommand = client.addCommandCenterItem({
    id: "open-subrepo-git-settings",
    title: "Configure Subrepo Git Projects",
    icon: "GitBranch",
    context: "global",
    keywords: ["git", "subrepo", "monorepo", "projects", "settings"],
    onSelect({ openSettings }) {
      openSettings(SETTINGS_ID);
    },
  });

  return () => {
    removeSettingsCommand();
    removeOpenPanelCommand();
    removeSettings();
    removePanel();
  };
}
