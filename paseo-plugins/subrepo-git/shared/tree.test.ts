import assert from "node:assert/strict";
import test from "node:test";
import type { SubrepoStatus } from "./subrepo-git.ts";
import { buildFlattenedSubrepoTree } from "./tree.ts";

function makeRepo(
  relativePath: string,
  overrides?: Partial<SubrepoStatus>,
): SubrepoStatus {
  const parts = relativePath.split("/");
  return {
    relativePath,
    name: parts[parts.length - 1],
    branch: "main",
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
    ...overrides,
  };
}

test("compresses single-child repo folder chains and nests repos cleanly", () => {
  const repos = [
    makeRepo("apps/sidp/sidp-console-web"),
    makeRepo("apps/sidp/sidp-torna"),
    makeRepo("ecx-smart-brain", {
      unstagedCount: 1,
      untrackedCount: 1,
      totalChanges: 2,
      files: [
        {
          path: "src/wiki/index.ts",
          code: "M",
          xy: ".M",
          staged: false,
          unstaged: true,
          untracked: false,
          conflicted: false,
        },
        {
          path: "README.md",
          code: "?",
          xy: "??",
          staged: false,
          unstaged: false,
          untracked: true,
          conflicted: false,
        },
      ],
    }),
    makeRepo("temp/openwiki-ab-indicator-alarm", { totalChanges: 1, untrackedCount: 1 }),
    makeRepo("temp/openwiki-pilot/ems-antv-design", { totalChanges: 1, unstagedCount: 1 }),
    makeRepo("temp/openwiki-pilot/ems-integrated-management", { totalChanges: 2, untrackedCount: 2 }),
  ];

  const rows = buildFlattenedSubrepoTree(repos, {
    collapsedDirs: new Set(["temp"]),
    expandedRepos: new Set(["ecx-smart-brain"]),
    collapsedFileDirs: new Set(),
  });

  // apps/sidp should compress into one folder row at depth 0
  const appsRow = rows.find((row) => row.kind === "dir" && row.dirPath === "apps/sidp");
  assert.ok(appsRow && appsRow.kind === "dir");
  assert.equal(appsRow.displayName, "apps/sidp");
  assert.equal(appsRow.depth, 0);
  assert.equal(appsRow.repoCount, 2);

  // temp is collapsed, so none of temp/* repos should be emitted
  const tempRow = rows.find((row) => row.kind === "dir" && row.dirPath === "temp");
  assert.ok(tempRow && tempRow.kind === "dir");
  assert.equal(tempRow.repoCount, 3);
  assert.equal(tempRow.changedRepoCount, 3);
  assert.equal(
    rows.some((row) => row.kind === "repo" && row.repo.relativePath.startsWith("temp/")),
    false,
  );

  // ecx-smart-brain expanded shows compressed file folder "src/wiki" at depth 1 and "index.ts" at depth 2
  const fileDirRow = rows.find((row) => row.kind === "file-dir");
  assert.ok(fileDirRow && fileDirRow.kind === "file-dir");
  assert.equal(fileDirRow.displayName, "src/wiki");
  assert.equal(fileDirRow.depth, 1);

  const indexFileRow = rows.find((row) => row.kind === "file" && row.displayName === "index.ts");
  assert.ok(indexFileRow && indexFileRow.kind === "file");
  assert.equal(indexFileRow.depth, 2);
});
