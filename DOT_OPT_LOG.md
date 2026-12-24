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
