import { execFile } from "node:child_process";
import { lstat, readdir } from "node:fs/promises";
import { basename, join, relative, sep } from "node:path";
import { promisify } from "node:util";
import {
  DEFAULT_IGNORE_DIRS,
  type SubrepoStatus,
  parsePorcelainV2,
} from "../shared/subrepo-git.ts";

const execFileAsync = promisify(execFile);

const MAX_REPOS = 100;
const DEFAULT_CONCURRENCY = 5;
const GIT_TIMEOUT_MS = 5_000;
const GIT_MAX_BUFFER = 2 * 1024 * 1024;

export interface ScanOptions {
  maxDepth?: number;
  ignoreDirs?: readonly string[];
  concurrency?: number;
  timeoutMs?: number;
}

export interface DiscoveredRepo {
  absPath: string;
  relativePath: string;
  name: string;
}

async function hasGitMarker(dirPath: string): Promise<boolean> {
  try {
    await lstat(join(dirPath, ".git"));
    return true;
  } catch {
    return false;
  }
}

function toPosixRelative(rootDir: string, targetDir: string): string {
  const rel = relative(rootDir, targetDir);
  return sep === "/" ? rel : rel.split(sep).join("/");
}

export async function discoverSubrepos(
  rootDir: string,
  options?: Pick<ScanOptions, "maxDepth" | "ignoreDirs">,
): Promise<{ repos: DiscoveredRepo[]; truncated: boolean }> {
  const maxDepth = Math.min(4, Math.max(1, options?.maxDepth ?? 2));
  const ignored = new Set(options?.ignoreDirs ?? DEFAULT_IGNORE_DIRS);
  const repos: DiscoveredRepo[] = [];
  let truncated = false;

  async function walk(currentDir: string, depth: number): Promise<void> {
    if (depth > maxDepth || truncated) return;

    let entries;
    try {
      entries = await readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (truncated) return;
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue;
      if (ignored.has(entry.name)) continue;

      const childPath = join(currentDir, entry.name);
      if (await hasGitMarker(childPath)) {
        if (repos.length >= MAX_REPOS) {
          truncated = true;
          return;
        }
        repos.push({
          absPath: childPath,
          relativePath: toPosixRelative(rootDir, childPath),
          name: basename(childPath),
        });
        continue;
      }

      if (depth < maxDepth) {
        await walk(childPath, depth + 1);
      }
    }
  }

  await walk(rootDir, 1);
  return { repos, truncated };
}

async function inspectSubrepo(
  repo: DiscoveredRepo,
  timeoutMs: number,
): Promise<SubrepoStatus> {
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["--no-optional-locks", "-C", repo.absPath, "status", "--porcelain=v2", "--branch", "-z"],
      {
        encoding: "utf8",
        timeout: timeoutMs,
        maxBuffer: GIT_MAX_BUFFER,
        windowsHide: true,
        env: {
          ...process.env,
          GIT_OPTIONAL_LOCKS: "0",
        },
      },
    );

    const parsed = parsePorcelainV2(stdout);
    return {
      relativePath: repo.relativePath,
      name: repo.name,
      ...parsed,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      relativePath: repo.relativePath,
      name: repo.name,
      branch: "?",
      detached: false,
      ahead: 0,
      behind: 0,
      stagedCount: 0,
      unstagedCount: 0,
      untrackedCount: 0,
      conflictedCount: 0,
      totalChanges: 0,
      files: [],
      filesTruncated: false,
      error: message,
    };
  }
}

export async function scanWorkspaceSubrepos(
  rootDir: string,
  options?: ScanOptions,
): Promise<{ repos: SubrepoStatus[]; truncated: boolean }> {
  const { repos: discovered, truncated } = await discoverSubrepos(rootDir, options);
  if (discovered.length === 0) {
    return { repos: [], truncated };
  }

  const concurrency = Math.max(1, Math.min(options?.concurrency ?? DEFAULT_CONCURRENCY, discovered.length));
  const timeoutMs = options?.timeoutMs ?? GIT_TIMEOUT_MS;
  const results = new Array<SubrepoStatus>(discovered.length);
  let nextIndex = 0;

  async function worker() {
    for (;;) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= discovered.length) return;
      results[current] = await inspectSubrepo(discovered[current], timeoutMs);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { repos: results, truncated };
}
