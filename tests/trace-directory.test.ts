import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runTrace } from "../src/core/trace.js";

const instant = "2026-01-02T03:04:05.678Z";
const timestampId = "2026-01-02T03-04-05-678Z";

describe("trace directory allocation", () => {
  let cwd: string;

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), "agent-run-trace-directory-"));
  });

  afterEach(() => {
    vi.useRealTimers();
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  it("preserves both reports when two runs start in the same millisecond", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(instant));
    const outDir = path.join("nested", ".traces");
    const run = (message: string) => runTrace({
      cwd,
      outDir,
      command: [process.execPath, "-e", "console.log(process.argv[1])", message]
    });

    const first = run("first");
    const second = run("second");

    expect(first.manifest.traceId).toBe(timestampId);
    expect(second.traceDir).not.toBe(first.traceDir);
    for (const [result, message] of [[first, "first"], [second, "second"]] as const) {
      expect(result.manifest.exitCode).toBe(0);
      expect(path.basename(result.traceDir)).toBe(result.manifest.traceId);
      const saved = JSON.parse(fs.readFileSync(path.join(result.traceDir, "manifest.json"), "utf8"));
      expect(saved.traceId).toBe(result.manifest.traceId);
      expect(saved.command.at(-1)).toBe(message);
      expect(fs.readFileSync(path.join(result.traceDir, "stdout.log"), "utf8").trim()).toBe(message);
      expect(fs.readFileSync(path.join(result.traceDir, "report.md"), "utf8")).toContain(result.manifest.traceId);
    }
  });

  it.each(["relative", "absolute"])("rejects a missing cwd before running or writing %s output", (kind) => {
    const missing = path.join(cwd, "not-a-project");
    const marker = path.join(cwd, "did-run");
    const outDir = kind === "absolute" ? path.join(cwd, ".traces") : ".traces";

    expect(() => runTrace({
      cwd: missing,
      outDir,
      command: [process.execPath, "-e", "require('node:fs').writeFileSync(process.argv[1], 'ran')", marker]
    })).toThrow(/working directory/i);
    expect(fs.existsSync(missing)).toBe(false);
    expect(fs.existsSync(marker)).toBe(false);
    expect(fs.existsSync(path.resolve(missing, outDir))).toBe(false);
  });
});
