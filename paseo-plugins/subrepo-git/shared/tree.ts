import type { SubrepoFileChange, SubrepoStatus } from "./subrepo-git.ts";

export type TreeRow =
  | {
      kind: "dir";
      key: string;
      dirPath: string;
      displayName: string;
      depth: number;
      repoCount: number;
      changedRepoCount: number;
      totalChanges: number;
      trackedChangesCount: number;
      conflictedCount: number;
      collapsed: boolean;
    }
  | {
      kind: "repo";
      key: string;
      repo: SubrepoStatus;
      displayName: string;
      depth: number;
      expandable: boolean;
      expanded: boolean;
    }
  | {
      kind: "file-dir";
      key: string;
      repoPath: string;
      dirPath: string;
      displayName: string;
      depth: number;
      fileCount: number;
      collapsed: boolean;
    }
  | {
      kind: "file";
      key: string;
      repoPath: string;
      file: SubrepoFileChange;
      displayName: string;
      depth: number;
    }
  | {
      kind: "repo-note";
      key: string;
      repoPath: string;
      text: string;
      tone: "danger" | "muted";
      depth: number;
    };

interface RepoDirNode {
  name: string;
  fullPath: string;
  dirs: Map<string, RepoDirNode>;
  repos: { name: string; repo: SubrepoStatus }[];
}

interface CompressedRepoDirNode {
  displayName: string;
  fullPath: string;
  dirs: CompressedRepoDirNode[];
  repos: { name: string; repo: SubrepoStatus }[];
  repoCount: number;
  changedRepoCount: number;
  totalChanges: number;
  trackedChangesCount: number;
  conflictedCount: number;
}

interface FileDirNode {
  name: string;
  fullPath: string;
  dirs: Map<string, FileDirNode>;
  files: { name: string; file: SubrepoFileChange }[];
}

interface CompressedFileDirNode {
  displayName: string;
  fullPath: string;
  dirs: CompressedFileDirNode[];
  files: { name: string; file: SubrepoFileChange }[];
  fileCount: number;
}

function buildRepoTree(repos: readonly SubrepoStatus[]): RepoDirNode {
  const root: RepoDirNode = { name: "", fullPath: "", dirs: new Map(), repos: [] };

  for (const repo of repos) {
    const segments = repo.relativePath.split("/").filter(Boolean);
    if (segments.length === 0) continue;

    let current = root;
    for (let i = 0; i < segments.length - 1; i += 1) {
      const segment = segments[i];
      const nextPath = current.fullPath ? `${current.fullPath}/${segment}` : segment;
      let child = current.dirs.get(segment);
      if (!child) {
        child = { name: segment, fullPath: nextPath, dirs: new Map(), repos: [] };
        current.dirs.set(segment, child);
      }
      current = child;
    }

    current.repos.push({ name: segments[segments.length - 1], repo });
  }

  return root;
}

function compressRepoDir(node: RepoDirNode): CompressedRepoDirNode {
  let cursor = node;
  let displayName = node.name;

  while (cursor.dirs.size === 1 && cursor.repos.length === 0) {
    const [onlyChild] = cursor.dirs.values();
    displayName = displayName ? `${displayName}/${onlyChild.name}` : onlyChild.name;
    cursor = onlyChild;
  }

  const dirs = Array.from(cursor.dirs.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(compressRepoDir);

  const repos = [...cursor.repos].sort((a, b) => a.name.localeCompare(b.name));

  let repoCount = repos.length;
  let changedRepoCount = repos.filter((item) => item.repo.totalChanges > 0 || Boolean(item.repo.error)).length;
  let totalChanges = repos.reduce((sum, item) => sum + item.repo.totalChanges, 0);
  let trackedChangesCount = repos.reduce(
    (sum, item) =>
      sum + item.repo.stagedCount + item.repo.unstagedCount + item.repo.conflictedCount,
    0,
  );
  let conflictedCount = repos.reduce((sum, item) => sum + item.repo.conflictedCount, 0);

  for (const child of dirs) {
    repoCount += child.repoCount;
    changedRepoCount += child.changedRepoCount;
    totalChanges += child.totalChanges;
    trackedChangesCount += child.trackedChangesCount;
    conflictedCount += child.conflictedCount;
  }

  return {
    displayName,
    fullPath: cursor.fullPath,
    dirs,
    repos,
    repoCount,
    changedRepoCount,
    totalChanges,
    trackedChangesCount,
    conflictedCount,
  };
}

function buildFileTree(files: readonly SubrepoFileChange[]): FileDirNode {
  const root: FileDirNode = { name: "", fullPath: "", dirs: new Map(), files: [] };

  for (const file of files) {
    const isUntrackedDir = file.path.endsWith("/");
    const trimmed = isUntrackedDir ? file.path.slice(0, -1) : file.path;
    const segments = trimmed.split("/").filter(Boolean);
    if (segments.length === 0) continue;

    let current = root;
    for (let i = 0; i < segments.length - 1; i += 1) {
      const segment = segments[i];
      const nextPath = current.fullPath ? `${current.fullPath}/${segment}` : segment;
      let child = current.dirs.get(segment);
      if (!child) {
        child = { name: segment, fullPath: nextPath, dirs: new Map(), files: [] };
        current.dirs.set(segment, child);
      }
      current = child;
    }

    const leafName = `${segments[segments.length - 1]}${isUntrackedDir ? "/" : ""}`;
    current.files.push({ name: leafName, file });
  }

  return root;
}

function compressFileDir(node: FileDirNode): CompressedFileDirNode {
  let cursor = node;
  let displayName = node.name;

  while (cursor.dirs.size === 1 && cursor.files.length === 0) {
    const [onlyChild] = cursor.dirs.values();
    displayName = displayName ? `${displayName}/${onlyChild.name}` : onlyChild.name;
    cursor = onlyChild;
  }

  const dirs = Array.from(cursor.dirs.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(compressFileDir);

  const files = [...cursor.files].sort((a, b) => a.name.localeCompare(b.name));
  const fileCount = files.length + dirs.reduce((sum, child) => sum + child.fileCount, 0);

  return {
    displayName,
    fullPath: cursor.fullPath,
    dirs,
    files,
    fileCount,
  };
}

export interface FlattenTreeOptions {
  collapsedDirs: ReadonlySet<string>;
  expandedRepos: ReadonlySet<string>;
  collapsedFileDirs: ReadonlySet<string>;
}

/**
 * Builds a single flattened, compressed tree matching Paseo's native Explorer hierarchy:
 * folder chains -> sub-repositories -> file folder chains -> changed files.
 */
export function buildFlattenedSubrepoTree(
  repos: readonly SubrepoStatus[],
  options: FlattenTreeOptions,
): TreeRow[] {
  const root = buildRepoTree(repos);
  const topDirs = Array.from(root.dirs.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(compressRepoDir);
  const topRepos = [...root.repos].sort((a, b) => a.name.localeCompare(b.name));

  const rows: TreeRow[] = [];

  function pushFileDirChildren(
    repoPath: string,
    dirs: readonly CompressedFileDirNode[],
    files: readonly { name: string; file: SubrepoFileChange }[],
    depth: number,
  ) {
    for (const dir of dirs) {
      const dirKey = `${repoPath}::${dir.fullPath}`;
      const collapsed = options.collapsedFileDirs.has(dirKey);
      rows.push({
        kind: "file-dir",
        key: `file-dir:${dirKey}`,
        repoPath,
        dirPath: dirKey,
        displayName: dir.displayName,
        depth,
        fileCount: dir.fileCount,
        collapsed,
      });
      if (!collapsed) {
        pushFileDirChildren(repoPath, dir.dirs, dir.files, depth + 1);
      }
    }

    for (const entry of files) {
      rows.push({
        kind: "file",
        key: `file:${repoPath}:${entry.file.xy}:${entry.file.path}`,
        repoPath,
        file: entry.file,
        displayName: entry.file.origPath
          ? `${entry.file.origPath} → ${entry.name}`
          : entry.name,
        depth,
      });
    }
  }

  function pushRepo(name: string, repo: SubrepoStatus, depth: number) {
    const expandable = repo.files.length > 0 || Boolean(repo.error);
    const expanded = expandable && options.expandedRepos.has(repo.relativePath);
    rows.push({
      kind: "repo",
      key: `repo:${repo.relativePath}`,
      repo,
      displayName: name,
      depth,
      expandable,
      expanded,
    });

    if (!expanded) return;

    if (repo.error) {
      rows.push({
        kind: "repo-note",
        key: `note:err:${repo.relativePath}`,
        repoPath: repo.relativePath,
        text: repo.error,
        tone: "danger",
        depth: depth + 1,
      });
      return;
    }

    const fileRoot = buildFileTree(repo.files);
    const fileDirs = Array.from(fileRoot.dirs.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(compressFileDir);
    const rootFiles = [...fileRoot.files].sort((a, b) => a.name.localeCompare(b.name));

    pushFileDirChildren(repo.relativePath, fileDirs, rootFiles, depth + 1);

    if (repo.filesTruncated) {
      rows.push({
        kind: "repo-note",
        key: `note:trunc:${repo.relativePath}`,
        repoPath: repo.relativePath,
        text: `Showing first ${repo.files.length} of ${repo.totalChanges} changed files.`,
        tone: "muted",
        depth: depth + 1,
      });
    }
  }

  function pushRepoDir(dir: CompressedRepoDirNode, depth: number) {
    const collapsed = options.collapsedDirs.has(dir.fullPath);
    rows.push({
      kind: "dir",
      key: `dir:${dir.fullPath}`,
      dirPath: dir.fullPath,
      displayName: dir.displayName,
      depth,
      repoCount: dir.repoCount,
      changedRepoCount: dir.changedRepoCount,
      totalChanges: dir.totalChanges,
      trackedChangesCount: dir.trackedChangesCount,
      conflictedCount: dir.conflictedCount,
      collapsed,
    });
    if (collapsed) return;
    for (const childDir of dir.dirs) {
      pushRepoDir(childDir, depth + 1);
    }
    for (const item of dir.repos) {
      pushRepo(item.name, item.repo, depth + 1);
    }
  }

  for (const dir of topDirs) {
    pushRepoDir(dir, 0);
  }
  for (const item of topRepos) {
    pushRepo(item.name, item.repo, 0);
  }

  return rows;
}
