# Conformance evidence — MVP Profile 0.3

Spec: https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md

| Requirement | Evidence | Status |
|---|---|---|
| Public HTTPS site | https://phuoclh123.github.io/proofpay-agent-web/ | PASS |
| Root agent-manifest.json | `/agent-manifest.json` name/front_man/hocon, llm, peer_policy | PASS |
| Resolved data-only network JSON | `agents/proofpay-buyer.network.json`, `seller/proofpay-seller.network.json` | PASS |
| links.json peer map | `/links.json`, `agents/links.json` | PASS |
| Browser runtime validate/reject duplicate/missing/front | `runtime.js`, `tests/test_runtime.mjs` | PASS |
| Consent before peer contact | `loadPeer/executePeer` require consent===true; test C fetch-count=0, scenario never auto-ticks | PASS |
| Peer origin security | `validatePeerUrl`: https-only (localhost http), no credentials/schemes, external only explicit user URL, redirect/module origin checked; test D | PASS (self + explicit external); PARTIAL interoperability: no third-party seller yet |
| Private context deny-by-default | manifests/networks `sly_data`, receipt `private_context_sent: []` | PASS |
| Bounded execution | runtime_limits depth/invocations/timeout in networks | PASS |
| Fail closed invalid/tamper/denied | scenarios reject/tamper, tests | PASS |
| BYOK inference | LLM_BYOK configurable router, session-only | PARTIAL; DETERMINISTIC_FALLBACK without key, LLM_DEFAULT NOT_IMPLEMENTED |
| MCP/site action grounded capability | registered local site action `verify_delivery` schema/effect in UI/runtime | PARTIAL: no third-party MCP server |
| Cross-origin peer | external peer only if user types URL + ticks consent (`explicit-user-approved-external-peer`), CORS required; data-only seller graph executed by caller runtime via `executePeer` (peer JS never imported) | PARTIAL: same-team example, no third-party claim |
| Seller front-agent execution | data-only seller catalog interpreted by buyer runtime handlers, returns structured offers/dataset; prices independent of budget; budget tests 1/5/9/10 + invalid price/currency, seller-price-change flips decision; test A/B (112+ assertions, see V5_3_QA_REPORT.md) | PASS |
| Observable execution | workflow stages follow real events, steps, receipt, validator report, history | PASS |
| Video <2m entrant narrates | `docs/VIDEO-SCRIPT.md` | PENDING Le recording |

Not claimed: autonomous LLM, real payment, users, revenue, third-party integration.

Build: `proofpay-agent-web/2026-12-25-v5.3` (footer + receipt `build` field). Checker groups: structural PASS, execution NOT_TESTED by checker, security/integrity/interoperability PARTIAL — manual verification required.

QA evidence 2026-12-23T02:27:04.557Z: `docs/QA-EVIDENCE-2026-12-23.md` (desktop/mobile, consent/success/reject/tamper/Northwind/checker screenshots with sha256; historical 2026-12-23 run; current QA in V5_3_QA_REPORT.md).
