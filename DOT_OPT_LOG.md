# Dot optimization log

## 2026-12-24 — trace validation

- Baseline: `ce192fb2ea588988e703b1608fdf04bce1d594e6` (main; isolated optimization branch).
- Changes: Reject non-object JSON manifests rather than certifying an invalid trace as successful. Validate each artifact's file type once and skip parsing non-files, so misplaced report directories are identified without an uncaught exception. Seven new regression cases. Only the validator and its tests are touched. No release, CI, credentials or other changes.
- Verification:
  - Baseline on Node v24.24.0, npm 11.21.3, Vitest 4.1.11: npm ci --ignore-scripts --no-audit --no-fund; npm run check (lint, typecheck, 22/22 unit/integration tests in 7 files, build), npm run smoke, node scripts/release-dry-run.mjs all passed.
  - Original validator reproduced all seven new regression failures: null, false, 0 and the empty string incorrectly exited 0; array produced irrelevant missing-field messages; either report path being a directory raised an uncaught EISDIR instead of reporting which artifact was unusable.
  - After fix: npm run check passed (lint, typecheck, 29/29 Vitest cases across 7 files, build). npm run smoke passed (all six expected artifacts). node scripts/release-dry-run.mjs passed, packaging 40 files in dry run; git diff --check passed.
- Reviewed all seven open PRs: none change the two modified paths. Next: review the validated diff; consider additional manifest/artifact checks only when reproducible and distinct from existing PRs.
- No main update, deployment, release, CI edit or deletion.

## 2026-12-24 — second pass: concurrent trace directories and working-directory checks

- Previous dot-opt: `a8e9b25090875fe7b0c2a67ece2d9c530e9dc635`.
- Changes: Prevent an agent-run trace from overwriting an earlier run that starts in the same millisecond: atomically reserve the original timestamp directory, adding an atomic system-generated suffix only on collision, and retain consistency between trace ID, manifest, reports and directory. Reject a nonexistent/non-directory working directory before any output is created or command runs. Reviewed all seven open PRs; #28’s execution-error diagnostics touch different hunks of trace.ts and do not address either behavior. Only source and synthetic tests changed; no remote writes, CI/deployment/secrets changes or real agent calls.
- Verification in Dot cloud:
  - Baseline (unmodified dot-opt, Node v24.24.0, npm 11.21.3, Vitest 4.1.11): npm ci --ignore-scripts --no-audit --no-fund; npm run check (lint, typecheck, 29/29 Vitest cases in 7 files, build); npm run smoke (6 artifacts); node scripts/release-dry-run.mjs (40 files). All passed.
  - Red: npm test -- tests/trace-directory.test.ts failed all 3 new cases against the base SHA. Two same-millisecond runs reused one trace directory. When --cwd was missing with relative output, the CLI created the requested working directory and ran the wrapped command there; with absolute output it created a partial trace despite no command running.
  - Green after one source change: npm run check passed, including lint, tsc, 32/32 Vitest cases in 8 files and build. npm run smoke reported all 6 artifacts. node scripts/release-dry-run.mjs reported 40 files, and git diff --check passed.
  - Additional integration: launched two independent compiled CLI processes concurrently with the same deterministic timestamp and only synthetic printf-style Node commands. Before the fix one directory survived, losing one output; after it both distinct packs retained first and second outputs, and each passed scripts/validate-trace.mjs and dist/cli.js summarize. Both relative and absolute --out with a nonexistent --cwd now return exit 1 with a working-directory diagnostic without creating the cwd, output directory or wrapped-command marker.
- Next: review the two isolated fixes; all subprocess tests use synthetic local commands. No real agents or remote services.

## 2026-12-25 — Capture tracked final Git diff
- Compare tracked working tree with current HEAD for patch and stats, including staged edits; preserve pre-initial-commit fallback and existing redaction. Docs warn about pre-existing changes and review before sharing.
- 36/36 tests, lint/type/build/smoke/40-file pack; ten synthetic real CLI comparisons exactly matched native Git, untracked source not captured and fictional token redacted. No actual user history or agents.
