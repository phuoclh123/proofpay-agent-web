# Stage One conformance matrix — build proofpay-agent-web/2026-12-25-v5.3
Spec: Open Agentic Web MVP Profile 0.3 (cognizant-ai-labs/agentic-web) + Devpost rules. Official checker not run.
| Requirement | Implementation | Evidence | Status |
|---|---|---|---|
| Public agent manifest JSON | agent-manifest.json, agents/, seller/ | validateManifest tests A/G | PASS (structural) |
| Network definition, front agent | buyer/seller network JSON | validateNetwork tests A | PASS (structural) |
| Browser runtime executes graph | executeAgentGraph handlers + trace | tests H/I/M, live RELEASE | PARTIAL (data-only peer) |
| Consent before peer contact | loadPeer/executePeer consent gate | test C fetches=0 | PASS |
| Private context deny-by-default | sly_data + redact + safe request fields | tests A/F | PASS |
| Bounded execution | depth/invocations/remote/concurrency/timeout/loop/tool limits | tests H/J/L | PARTIAL (concurrency semaphore basic) |
| Site actions w/ schema+confirm | verify_delivery, release_trust + confirmation panel + consent binding | tests H/M | PASS (demo semantics) |
| BYOK inference | configurable router/model, structured plan validated | tests H/L/M (stubbed router) | PARTIAL (no real-router credential test) |
| Default inference | none on static hosting | manifest NOT_IMPLEMENTED | FAIL/NOT_IMPLEMENTED if MUST — verify vs spec |
| Peer interoperability | Northwind separate repo/origin, data-only | browser RELEASE $7 v5.2; re-verify v5.3 | PARTIAL (same team) |
| Receipt/audit | receipt v3 + validator + export | tests F/I/L/M | PASS |

| MCP baseline | JSON-RPC client+handler, consent-gated (docs/MCP.md, test N) | PARTIAL — live third-party MCP server NOT_VERIFIED |
