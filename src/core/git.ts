import { runQuiet } from "./shell.js";
import type { GitSnapshot } from "../types.js";

function readHead(cwd: string) {
  return runQuiet("git", ["rev-parse", "--verify", "--short", "HEAD"], cwd);
}

function trackedDiff(cwd: string, format: "--stat" | "--binary", hasHead: boolean) {
  // A HEAD comparison captures the net tracked state even if the child staged
  // its edits. Before the first commit, keep the index-to-worktree comparison.
  const base = hasHead ? ["HEAD"] : [];
  return runQuiet("git", ["diff", format, ...base, "--"], cwd);
}

export function captureGitSnapshot(cwd: string): GitSnapshot {
  const root = runQuiet("git", ["rev-parse", "--show-toplevel"], cwd);
  if (root.status !== 0) return { available: false };

  const head = readHead(cwd);
  const branch = runQuiet("git", ["branch", "--show-current"], cwd);
  const status = runQuiet("git", ["status", "--short"], cwd);
  const diffStat = trackedDiff(cwd, "--stat", head.status === 0);

  return {
    available: true,
    root: root.stdout.trim(),
    head: head.status === 0 ? head.stdout.trim() : undefined,
    branch: branch.stdout.trim() || undefined,
    status: status.stdout.trim(),
    diffStat: diffStat.stdout.trim()
  };
}

export function captureGitDiff(cwd: string): string {
  const diff = trackedDiff(cwd, "--binary", readHead(cwd).status === 0);
  return diff.status === 0 ? diff.stdout : "";
}
