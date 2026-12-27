# Changelog

## Unreleased

- Improve HTML report contrast and long-path wrapping, and make preformatted command, evidence and diff regions keyboard accessible.
- Explain process-start and output-capture failures in CLI summaries and reports without persisting native Error details; preserve child exit codes and flag incomplete output.
- Add a synthetic CI failure fixture and a manual, pinned artifact-upload recipe; refresh stale maintenance snapshots.

- Align the documented npm package contents with the actual `npm pack --dry-run` output, including `CHANGELOG.md`.

## 0.1.1

- Align the public npm release, README, package metadata, and GitHub release flow.
- Switch README quick start to `npx agent-run-trace-pack run -- npm test`.
- Keep source-mode instructions only for contributors.
- Include `CHANGELOG.md` in the npm package.

## 0.1.0

- Initial public npm CLI for local coding-agent trace packs.
- Added command wrapping, redacted stdout/stderr capture, git state capture, diff patch output, and Markdown/HTML/JSON reports.
- Added risk findings for destructive commands, public publish commands, pipe-to-shell, permission failures, and secret-like output.
