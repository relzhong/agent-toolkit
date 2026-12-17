import type { PluginClientContext } from "@getpaseo/plugin/client";
import { ProfileSyncSettings } from "./client/profile-sync-screen";

const SETTINGS_SCREEN_ID = "profiles-sync";

export default function contribute(client: PluginClientContext) {
  const removeSettings = client.addSettingsScreen({
    id: SETTINGS_SCREEN_ID,
    title: "Agent Toolkit Profiles",
    icon: "Users",
    Component: ProfileSyncSettings,
  });

  const removeCommand = client.addCommandCenterItem({
    id: "open-profiles-sync",
    title: "Sync Agent Toolkit Profiles",
    icon: "Users",
    context: "global",
    keywords: ["profiles", "agent-toolkit", "sync", "hosts"],
    onSelect({ openSettings }) {
      openSettings(SETTINGS_SCREEN_ID);
    },
  });

  return () => {
    removeCommand();
    removeSettings();
  };
}
