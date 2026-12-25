# Conformance matrix V5.2 — build proofpay-agent-web/2026-12-25-v5.2
Spec: https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md
Stage One: NOT VERIFIED (official checker not run; do not claim PASS).
| Requirement | Status | Evidence |
|---|---|---|
| Public manifest/network/links | PASS | agent-manifest.json, agents/, seller/, links.json |
| Data-only peer, no peer JS | PASS | runtime executePeer/executeAgentGraph; test H |
| Consent before contact | PASS | test C fetch-count 0 |
| Bounded depth/invocations/remote/concurrency/timeout/loop/tool | PARTIAL | runtime limits + executeAgentLoop; tests H/J/L; concurrency batching only |
| BYOK inference + router config | PARTIAL | LLM_BYOK, routerUrl UI, validateRouterUrl; test L. Provider/CORS dependent |
| Default inference | FAIL/NOT_IMPLEMENTED | Static hosting, no server secret/router; manifest honest. Deterministic fallback is not LLM |
| Streaming | NOT_IMPLEMENTED | Not claimed |
| Agent loop/tool calling | PARTIAL | Structured plan -> tool registry -> handlers, trace; not model-native multi-turn tool_calls |
| Site actions verify/release | PASS (demo) | dispatchSiteAction; release_trust in main flow after policy+proof+consent |
| Cross-origin Northwind | PARTIAL | Separate repo/origin, same team; browser RELEASE $7 v5.1; live Node test NOT EXECUTED in sandbox (fetch abort), parent re-verify v5.2 |
| Integrity | PARTIAL | SHA-256 checksum/integrity tag, not digital signature/identity |
| Settlement/payment | NOT_IMPLEMENTED | receipt settlement NOT_IMPLEMENTED |
| Video | PENDING | Le self-narrates <2m after product final |
