import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { captureGitDiff, captureGitSnapshot } from "../src/core/git.js";
import { runTrace } from "../src/core/trace.js";

const roots: string[] = [];

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8", windowsHide: true });
}

function repository(committed = true): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "trace-git-diff-"));
  roots.push(root);
  git(root, "init", "--quiet", "--template=");
  git(root, "config", "core.hooksPath", path.join(root, "no-hooks"));
  git(root, "config", "core.autocrlf", "false");
  for (const name of ["first.txt", "second.txt"]) {
    fs.writeFileSync(path.join(root, name), "baseline\n");
  }
  git(root, "add", "--", "first.txt", "second.txt");
  if (committed) {
    git(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
      "-c", "commit.gpgSign=false", "commit", "--quiet", "-m", "synthetic baseline");
  }
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe("tracked Git changes in trace packs", () => {
  it("retains a tracked patch and its stat after the wrapped command stages it", () => {
    const cwd = repository();
    const marker = ["ghp", "SYNTHETICForTraceTesting000000"].join("_");
    fs.writeFileSync(path.join(cwd, "first.txt"), `changed ${marker}\n`);
    fs.writeFileSync(path.join(cwd, "untracked.txt"), "not part of the diff\n");

    const { traceDir, manifest } = runTrace({
      cwd, outDir: ".traces", command: ["git", "add", "--", "first.txt"]
    });

    expect(manifest.exitCode).toBe(0);
    expect(manifest.gitBefore.diffStat).toContain("first.txt");
    expect(manifest.gitAfter.diffStat).toBe(manifest.gitBefore.diffStat);
    const patch = fs.readFileSync(path.join(traceDir, "diff.patch"), "utf8");
    expect(patch).toContain("+changed [REDACTED_GITHUB_TOKEN]");
    expect(patch).not.toContain(marker);
    expect(patch).not.toContain("untracked.txt");
  });

  it("captures the net tracked state across staged and unstaged edits without duplicate hunks", () => {
    const cwd = repository();
    fs.writeFileSync(path.join(cwd, "first.txt"), "intermediate index text\n");
    git(cwd, "add", "--", "first.txt");
    fs.writeFileSync(path.join(cwd, "first.txt"), "final first\n");
    fs.writeFileSync(path.join(cwd, "second.txt"), "final second\n");
    git(cwd, "add", "--", "second.txt");

    const patch = captureGitDiff(cwd);
    expect(patch).toBe(git(cwd, "diff", "--binary", "HEAD", "--"));
    expect(patch).toContain("+final first");
    expect(patch).toContain("+final second");
    expect(patch).not.toContain("intermediate index text");
    expect(captureGitSnapshot(cwd).diffStat).toBe(git(cwd, "diff", "--stat", "HEAD", "--").trim());
  });

  it("does not capture an index-only version when the working file is back at HEAD", () => {
    const cwd = repository();
    fs.writeFileSync(path.join(cwd, "first.txt"), "intermediate index text\n");
    git(cwd, "add", "--", "first.txt");
    fs.writeFileSync(path.join(cwd, "first.txt"), "baseline\n");
    expect(captureGitSnapshot(cwd).status).toContain("MM first.txt");
    expect(captureGitDiff(cwd)).toBe("");
    expect(captureGitSnapshot(cwd).diffStat).toBe("");
  });

  it("keeps the existing working-tree vs index fallback before the first commit", () => {
    const cwd = repository(false);
    fs.writeFileSync(path.join(cwd, "first.txt"), "changed before initial commit\n");
    expect(captureGitSnapshot(cwd).head).toBeUndefined();
    expect(captureGitDiff(cwd)).toBe(git(cwd, "diff", "--binary", "--"));
    expect(captureGitSnapshot(cwd).diffStat).toBe(git(cwd, "diff", "--stat", "--").trim());
  });
});
