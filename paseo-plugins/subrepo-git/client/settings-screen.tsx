import {
  type PluginSurfaceProps,
  type ProjectRef,
  useProject,
  useProjects,
  useSettings,
} from "@getpaseo/plugin/client";
import {
  ScrollView,
  SettingsAction,
  SettingsCard,
  SettingsInput,
  SettingsRow,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
  useToast,
} from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import {
  DEFAULT_IGNORE_DIRS,
  DEFAULT_SUBREPO_GIT_SETTINGS,
  subrepoGitSettings,
} from "../shared/subrepo-git.ts";

const DEPTH_OPTIONS = [
  { label: "1 level (direct children only)", value: "1" },
  { label: "2 levels (recommended)", value: "2" },
  { label: "3 levels", value: "3" },
  { label: "4 levels", value: "4" },
] as const;

interface ProjectToggleRowProps {
  projectRef: ProjectRef;
  enabled: boolean;
  disabled: boolean;
  onToggle: (projectId: string, next: boolean) => void;
}

function ProjectToggleRow({
  projectRef,
  enabled,
  disabled,
  onToggle,
}: ProjectToggleRowProps) {
  const project = useProject(projectRef, (item) => ({
    displayName: item.displayName,
    rootPath: item.rootPath,
    kind: item.kind,
  }));

  if (!project) return null;
  const kindLabel = project.kind === "git" ? "git root" : "non-git root";

  return (
    <SettingsSwitch
      label={project.displayName}
      hint={`${kindLabel} · ${project.rootPath}`}
      value={enabled}
      disabled={disabled}
      onValueChange={(next) => onToggle(projectRef.id, next)}
    />
  );
}

export function SubrepoGitSettingsScreen({ theme, layout }: PluginSurfaceProps) {
  const projectRefs = useProjects({
    orderBy: (a, b) => {
      const aNonGit = a.kind !== "git" ? 0 : 1;
      const bNonGit = b.kind !== "git" ? 0 : 1;
      if (aNonGit !== bNonGit) return aNonGit - bNonGit;
      return a.displayName.localeCompare(b.displayName);
    },
  });
  const settings = useSettings(subrepoGitSettings);
  const toast = useToast();
  const [ignoreDraft, setIgnoreDraft] = useState<string | null>(null);

  const values =
    settings.status === "ready" ? settings.values : DEFAULT_SUBREPO_GIT_SETTINGS;

  const saveNext = async (next: typeof values) => {
    if (settings.status !== "ready") return;
    const ok = await settings.save(next, settings.revision);
    if (!ok) {
      toast.error(settings.saveError ?? "Failed to save Subrepo Git settings.");
    }
  };

  const toggleProject = (projectId: string, enabled: boolean) => {
    const nextIds = enabled
      ? Array.from(new Set([...values.enabledProjectIds, projectId]))
      : values.enabledProjectIds.filter((id) => id !== projectId);
    void saveNext({ ...values, enabledProjectIds: nextIds });
  };

  const ignoreText = ignoreDraft ?? values.ignoreDirs.join(", ");

  const commitIgnoreDirs = () => {
    const parsed = ignoreText
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    setIgnoreDraft(null);
    void saveNext({
      ...values,
      ignoreDirs: parsed.length > 0 ? Array.from(new Set(parsed)) : [...DEFAULT_IGNORE_DIRS],
    });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.surface0 }}
      contentContainerStyle={{ padding: layout.compact ? 12 : 20, gap: 16 }}
    >
      <SettingsSection title="Enabled Projects">
        <SettingsCard>
          <SettingsRow
            label="Per-project opt-in"
            hint="Only enabled projects scan subdirectories for nested Git repositories. Non-Git projects are listed first."
          />
          {projectRefs.length === 0 ? (
            <SettingsRow label="No projects found on this host" />
          ) : (
            projectRefs.map((projectRef) => (
              <ProjectToggleRow
                key={projectRef.key}
                projectRef={projectRef}
                enabled={values.enabledProjectIds.includes(projectRef.id)}
                disabled={settings.status !== "ready" || settings.saving}
                onToggle={toggleProject}
              />
            ))
          )}
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Scanner Options">
        <SettingsCard>
          <SettingsSelect
            label="Maximum scan depth"
            hint="How many directory levels below the workspace root to search for .git folders or worktree files."
            value={String(values.maxDepth)}
            options={DEPTH_OPTIONS}
            disabled={settings.status !== "ready" || settings.saving}
            onValueChange={(next) => {
              const parsed = Number.parseInt(next, 10);
              if (parsed >= 1 && parsed <= 4) {
                void saveNext({ ...values, maxDepth: parsed });
              }
            }}
          />
          <SettingsInput
            label="Ignored directory names"
            hint="Comma-separated directory names skipped during discovery."
            initialValue={ignoreText}
            onChangeText={setIgnoreDraft}
            disabled={settings.status !== "ready" || settings.saving}
          />
          <SettingsAction
            label="Apply ignored directories"
            hint={`Currently skipping ${values.ignoreDirs.length} directory names.`}
            actionLabel="Save"
            onPress={commitIgnoreDirs}
            disabled={settings.status !== "ready" || settings.saving || ignoreDraft === null}
          />
        </SettingsCard>
      </SettingsSection>
    </ScrollView>
  );
}
