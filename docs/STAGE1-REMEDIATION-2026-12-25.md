# Stage One remediation 2026-12-25

- Data-only peer composition: buyer runtime interprets seller network graph/catalog; no peer JavaScript import/execution.
- Agent graph delegation trace, bounded depth/invocations/concurrency/timeout enforced.
- BYOK OpenAI-compatible inference implemented; key session-only, never sent to peer; deterministic fallback.
- Site action dispatcher with JSON-schema-like validation; irreversible release requires confirmation.
- Official checker: NOT RUN in this environment because cloned official code failed execution-risk check; parent must run `node conformance/check_site.mjs <live-url>` after deploy or approve execution.
- Tests: 58 assertions A-H.
