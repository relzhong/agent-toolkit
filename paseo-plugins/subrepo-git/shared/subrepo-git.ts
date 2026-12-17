import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const DEFAULT_IGNORE_DIRS = [
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  "target",
  ".venv",
  "venv",
  ".next",
  ".turbo",
  ".cache",
  "vendor",
  "__pycache__",
  "tmp",
  ".tmp",
] as const;

export const SubrepoGitSettingsSchema = z.object({
  enabledProjectIds: z.array(z.string()).default([]),
  maxDepth: z.number().int().min(1).max(4).default(2),
  ignoreDirs: z.array(z.string()).default([...DEFAULT_IGNORE_DIRS]),
});

export type SubrepoGitSettings = z.infer<typeof SubrepoGitSettingsSchema>;

export const DEFAULT_SUBREPO_GIT_SETTINGS: SubrepoGitSettings = {
  enabledProjectIds: [],
  maxDepth: 2,
  ignoreDirs: [...DEFAULT_IGNORE_DIRS],
};

export const subrepoGitSettings = defineSettings({
  id: "config",
  scope: "host",
  version: 1,
  schema: SubrepoGitSettingsSchema,
});

export const FileChangeCodeSchema = z.enum(["M", "A", "D", "R", "?", "U"]);
export type FileChangeCode = z.infer<typeof FileChangeCodeSchema>;

export const SubrepoFileChangeSchema = z.object({
  path: z.string(),
  origPath: z.string().optional(),
  code: FileChangeCodeSchema,
  xy: z.string(),
  staged: z.boolean(),
  unstaged: z.boolean(),
  untracked: z.boolean(),
  conflicted: z.boolean(),
});

export type SubrepoFileChange = z.infer<typeof SubrepoFileChangeSchema>;

export const SubrepoStatusSchema = z.object({
  relativePath: z.string(),
  name: z.string(),
  branch: z.string(),
  detached: z.boolean(),
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
  stagedCount: z.number().int().nonnegative(),
  unstagedCount: z.number().int().nonnegative(),
  untrackedCount: z.number().int().nonnegative(),
  conflictedCount: z.number().int().nonnegative(),
  totalChanges: z.number().int().nonnegative(),
  files: z.array(SubrepoFileChangeSchema),
  filesTruncated: z.boolean(),
  error: z.string().optional(),
});

export type SubrepoStatus = z.infer<typeof SubrepoStatusSchema>;

export const scanSubreposRpc = defineRpc({
  name: "subrepo-git.scan",
  input: z.object({
    workspaceId: z.string().min(1),
  }),
  output: z.discriminatedUnion("status", [
    z.object({
      status: z.literal("disabled"),
      projectId: z.string().nullable(),
    }),
    z.object({
      status: z.literal("error"),
      error: z.string(),
    }),
    z.object({
      status: z.literal("ok"),
      projectId: z.string(),
      rootDirectory: z.string(),
      scannedAt: z.number(),
      repos: z.array(SubrepoStatusSchema),
      reposTruncated: z.boolean(),
    }),
  ]),
});

export const MAX_FILES_PER_REPO = 200;

export interface ParsedPorcelainV2 {
  branch: string;
  detached: boolean;
  ahead: number;
  behind: number;
  stagedCount: number;
  unstagedCount: number;
  untrackedCount: number;
  conflictedCount: number;
  totalChanges: number;
  files: SubrepoFileChange[];
  filesTruncated: boolean;
}

function splitLeadingFields(record: string, fieldCount: number): string[] {
  const fields: string[] = [];
  let cursor = 0;
  for (let i = 0; i < fieldCount; i += 1) {
    const spaceIndex = record.indexOf(" ", cursor);
    if (spaceIndex < 0) {
      fields.push(record.slice(cursor));
      return fields;
    }
    fields.push(record.slice(cursor, spaceIndex));
    cursor = spaceIndex + 1;
  }
  fields.push(record.slice(cursor));
  return fields;
}

function pickChangeCode(xy: string, conflicted: boolean): FileChangeCode {
  if (conflicted) return "U";
  const x = xy[0] ?? ".";
  const y = xy[1] ?? ".";
  if (x === "R" || y === "R") return "R";
  if (x === "A" && y === ".") return "A";
  if (x === "D" || y === "D") return "D";
  return "M";
}

/**
 * Parses `git status --porcelain=v2 --branch -z` output.
 */
export function parsePorcelainV2(raw: string): ParsedPorcelainV2 {
  const tokens = raw.split("\0");
  let branch = "HEAD";
  let detached = false;
  let oidShort = "";
  let ahead = 0;
  let behind = 0;
  let stagedCount = 0;
  let unstagedCount = 0;
  let untrackedCount = 0;
  let conflictedCount = 0;
  let totalChanges = 0;
  const files: SubrepoFileChange[] = [];
  let filesTruncated = false;

  const pushFile = (entry: SubrepoFileChange) => {
    totalChanges += 1;
    if (files.length < MAX_FILES_PER_REPO) {
      files.push(entry);
    } else {
      filesTruncated = true;
    }
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;

    if (token.startsWith("# ")) {
      if (token.startsWith("# branch.oid ")) {
        const oid = token.slice("# branch.oid ".length).trim();
        if (oid && oid !== "(initial)") {
          oidShort = oid.slice(0, 7);
        }
      } else if (token.startsWith("# branch.head ")) {
        const head = token.slice("# branch.head ".length).trim();
        if (head === "(detached)") {
          detached = true;
          branch = oidShort ? `detached@${oidShort}` : "(detached)";
        } else {
          detached = false;
          branch = head;
        }
      } else if (token.startsWith("# branch.ab ")) {
        const match = /^# branch\.ab \+(\d+) -(\d+)$/.exec(token.trim());
        if (match) {
          ahead = Number.parseInt(match[1], 10);
          behind = Number.parseInt(match[2], 10);
        }
      }
      continue;
    }

    if (token.startsWith("? ")) {
      untrackedCount += 1;
      pushFile({
        path: token.slice(2),
        code: "?",
        xy: "??",
        staged: false,
        unstaged: false,
        untracked: true,
        conflicted: false,
      });
      continue;
    }

    if (token.startsWith("1 ")) {
      const parts = splitLeadingFields(token, 8);
      const xy = parts[1] ?? "..";
      const filePath = parts[8] ?? "";
      const staged = (xy[0] ?? ".") !== ".";
      const unstaged = (xy[1] ?? ".") !== ".";
      if (staged) stagedCount += 1;
      if (unstaged) unstagedCount += 1;
      pushFile({
        path: filePath,
        code: pickChangeCode(xy, false),
        xy,
        staged,
        unstaged,
        untracked: false,
        conflicted: false,
      });
      continue;
    }

    if (token.startsWith("2 ")) {
      const parts = splitLeadingFields(token, 9);
      const xy = parts[1] ?? "..";
      const filePath = parts[9] ?? "";
      const origPath = tokens[i + 1] ?? "";
      i += 1;
      const staged = (xy[0] ?? ".") !== ".";
      const unstaged = (xy[1] ?? ".") !== ".";
      if (staged) stagedCount += 1;
      if (unstaged) unstagedCount += 1;
      pushFile({
        path: filePath,
        origPath: origPath || undefined,
        code: pickChangeCode(xy, false),
        xy,
        staged,
        unstaged,
        untracked: false,
        conflicted: false,
      });
      continue;
    }

    if (token.startsWith("u ")) {
      const parts = splitLeadingFields(token, 10);
      const xy = parts[1] ?? "UU";
      const filePath = parts[10] ?? "";
      conflictedCount += 1;
      pushFile({
        path: filePath,
        code: "U",
        xy,
        staged: false,
        unstaged: true,
        untracked: false,
        conflicted: true,
      });
    }
  }

  return {
    branch,
    detached,
    ahead,
    behind,
    stagedCount,
    unstagedCount,
    untrackedCount,
    conflictedCount,
    totalChanges,
    files,
    filesTruncated,
  };
}
