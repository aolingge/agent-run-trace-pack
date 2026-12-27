import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import type { RunOptions, RunResult, TraceManifest } from "../types.js";
import { captureGitDiff, captureGitSnapshot } from "./git.js";
import { redactText } from "./redact.js";
import { analyzeRun } from "./risk.js";
import { renderHtmlReport, renderMarkdownReport } from "../report/render.js";
import { resolveCommand } from "./shell.js";
import { describeExecutionError } from "./execution.js";

export function runTrace(options: RunOptions): RunResult {
  if (options.command.length === 0) throw new Error("No command provided after --");

  if (!fs.statSync(options.cwd, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`Working directory does not exist or is not a directory: ${options.cwd}`);
  }

  const startedAtDate = new Date();
  const traceDir = reserveTraceDirectory(path.resolve(options.cwd, options.outDir), startedAtDate);
  const traceId = path.basename(traceDir);

  const gitBefore = captureGitSnapshot(options.cwd);
  const command = options.command;
  const result = spawnSync(resolveCommand(command[0]), command.slice(1), {
    cwd: options.cwd,
    encoding: "utf8",
    shell: false,
    windowsHide: true,
    maxBuffer: 1024 * 1024
  });

  const endedAtDate = new Date();
  const stdout = redactText(result.stdout ?? "");
  const stderr = redactText(result.stderr ?? "");
  const diff = redactText(captureGitDiff(options.cwd));
  const gitAfter = captureGitSnapshot(options.cwd);
  const findings = analyzeRun(command, result.stdout ?? "", result.stderr ?? "").map((finding) => ({
    ...finding,
    evidence: finding.evidence ? redactText(finding.evidence) : undefined
  }));
  const redactedCommand = command.map((part) => redactText(part));
  const executionError = describeExecutionError(result.error);
  if (executionError) {
    findings.push({
      id: "execution-error",
      severity: "P1",
      title: `Command execution failed (${executionError.code})`,
      detail: executionError.message,
      evidence: undefined,
      suggestion: executionError.code === "ENOBUFS"
        ? "Reduce command output and run again; do not treat this capture as a complete transcript."
        : "Check the executable, working directory, permissions and platform invocation, then run again."
    });
  }

  fs.writeFileSync(path.join(traceDir, "stdout.log"), stdout);
  fs.writeFileSync(path.join(traceDir, "stderr.log"), stderr);
  fs.writeFileSync(path.join(traceDir, "diff.patch"), diff);

  const manifest: TraceManifest = {
    schemaVersion: 1,
    tool: "agent-run-trace-pack",
    traceId,
    command: redactedCommand,
    cwd: options.cwd,
    startedAt: startedAtDate.toISOString(),
    endedAt: endedAtDate.toISOString(),
    durationMs: endedAtDate.getTime() - startedAtDate.getTime(),
    exitCode: result.status,
    signal: result.signal,
    ...(executionError ? { executionError } : {}),
    gitBefore,
    gitAfter,
    findings,
    files: {
      stdout: "stdout.log",
      stderr: "stderr.log",
      diff: "diff.patch",
      markdown: "report.md",
      html: "report.html",
      json: "manifest.json"
    }
  };

  fs.writeFileSync(path.join(traceDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(path.join(traceDir, "report.md"), renderMarkdownReport(manifest));
  fs.writeFileSync(path.join(traceDir, "report.html"), renderHtmlReport(manifest));

  return { manifest, traceDir };
}

function reserveTraceDirectory(outputRoot: string, date: Date): string {
  fs.mkdirSync(outputRoot, { recursive: true });
  const candidate = path.join(outputRoot, date.toISOString().replace(/[:.]/g, "-"));
  try {
    fs.mkdirSync(candidate);
    return candidate;
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    return fs.mkdtempSync(`${candidate}-`);
  }
}
