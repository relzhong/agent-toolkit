import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { parsePorcelainV2 } from "../shared/subrepo-git.ts";
import { scanWorkspaceSubrepos } from "./scan-repos.ts";

const execFileAsync = promisify(execFile);

async function runGit(cwd: string, args: string[]) {
  await execFileAsync("git", args, {
    cwd,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  });
}

test("parsePorcelainV2 parses branch, ahead/behind, renames, conflicts, untracked, and spaced paths", () => {
  const sample = [
    "# branch.oid 0123456789abcdef0123456789abcdef01234567",
    "# branch.head feat/subrepo",
    "# branch.upstream origin/feat/subrepo",
    "# branch.ab +2 -1",
    "1 .M N... 100644 100644 100644 aaa bbb src/my file.ts",
    "1 A. N... 000000 100644 100644 000 ccc src/added.ts",
    "2 R. N... 100644 100644 100644 ddd eee R100 src/new name.ts",
    "src/old name.ts",
    "u UU N... 100644 100644 100644 100644 111 222 333 src/conflict.ts",
    "? notes/untracked file.md",
    "",
  ].join("\0");

  const parsed = parsePorcelainV2(sample);
  assert.equal(parsed.branch, "feat/subrepo");
  assert.equal(parsed.detached, false);
  assert.equal(parsed.ahead, 2);
  assert.equal(parsed.behind, 1);
  assert.equal(parsed.stagedCount, 2);
  assert.equal(parsed.unstagedCount, 1);
  assert.equal(parsed.untrackedCount, 1);
  assert.equal(parsed.conflictedCount, 1);
  assert.equal(parsed.totalChanges, 5);
  assert.equal(parsed.files[0].path, "src/my file.ts");
  assert.equal(parsed.files[0].code, "M");
  assert.equal(parsed.files[2].code, "R");
  assert.equal(parsed.files[2].path, "src/new name.ts");
  assert.equal(parsed.files[2].origPath, "src/old name.ts");
  assert.equal(parsed.files[3].code, "U");
  assert.equal(parsed.files[4].code, "?");
});

test("scanWorkspaceSubrepos discovers nested repos and worktrees while respecting ignoreDirs and maxDepth", async () => {
  const root = await mkdtemp(join(tmpdir(), "paseo-subrepo-git-test-"));
  try {
    // 1. Clean depth-1 repo
    const cleanRepo = join(root, "app-clean");
    await mkdir(cleanRepo, { recursive: true });
    await runGit(cleanRepo, ["init", "-b", "main"]);
    await writeFile(join(cleanRepo, "README.md"), "# clean\n");
    await runGit(cleanRepo, ["add", "."]);
    await runGit(cleanRepo, ["commit", "-m", "init"]);

    // 2. Dirty depth-2 repo
    const dirtyRepo = join(root, "services", "api");
    await mkdir(dirtyRepo, { recursive: true });
    await runGit(dirtyRepo, ["init", "-b", "feat/orders"]);
    await writeFile(join(dirtyRepo, "index.ts"), "export const a = 1;\n");
    await runGit(dirtyRepo, ["add", "."]);
    await runGit(dirtyRepo, ["commit", "-m", "init"]);
    await writeFile(join(dirtyRepo, "index.ts"), "export const a = 2;\n");
    await writeFile(join(dirtyRepo, "staged.ts"), "export const b = 1;\n");
    await runGit(dirtyRepo, ["add", "staged.ts"]);
    await writeFile(join(dirtyRepo, "scratch.txt"), "temp\n");

    // 3. Worktree repo (.git is a file, not a directory)
    const wtDir = join(root, "services", "api-wt");
    await runGit(dirtyRepo, ["worktree", "add", "-b", "fix/wt", wtDir]);
    await writeFile(join(wtDir, "wt-note.txt"), "worktree change\n");

    // 4. Ignored directory with .git (must be skipped)
    const ignoredRepo = join(root, "node_modules", "ignored-pkg");
    await mkdir(join(ignoredRepo, ".git"), { recursive: true });

    // 5. Beyond maxDepth=2 (depth 3, must be skipped)
    const deepRepo = join(root, "deep", "level2", "too-deep");
    await mkdir(join(deepRepo, ".git"), { recursive: true });

    const { repos, truncated } = await scanWorkspaceSubrepos(root, { maxDepth: 2 });
    assert.equal(truncated, false);
    assert.deepEqual(
      repos.map((repo) => repo.relativePath),
      ["app-clean", "services/api", "services/api-wt"],
    );

    const [clean, api, wt] = repos;
    assert.equal(clean.branch, "main");
    assert.equal(clean.totalChanges, 0);

    assert.equal(api.branch, "feat/orders");
    assert.equal(api.stagedCount, 1);
    assert.equal(api.unstagedCount, 1);
    assert.equal(api.untrackedCount, 1);
    assert.equal(api.totalChanges, 3);

    assert.equal(wt.branch, "fix/wt");
    assert.equal(wt.untrackedCount, 1);
    assert.equal(wt.totalChanges, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
