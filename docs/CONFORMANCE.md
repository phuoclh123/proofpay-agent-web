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
| Seller front-agent execution | data-only seller catalog interpreted by buyer runtime handlers, returns structured offers/dataset; prices independent of budget; budget tests 1/5/9/10 + invalid price/currency, seller-price-change flips decision; test A/B (119 assertions, see V5_3_QA_REPORT.md) | PASS |
| Observable execution | workflow stages follow real events, steps, receipt, validator report, history | PASS |
| Video <2m entrant narrates | 70s video, Le Vietnamese narration + burned-in English subtitles, concept 5 | READY locally; YouTube public upload pending |

Not claimed: autonomous LLM, real payment, users, revenue, third-party integration.

Build: `proofpay-agent-web/2026-12-25-v5.3` (footer + receipt `build` field). Official checker (local copy, 2026-12-25): files meet Stage 1 criteria, 21/22 PASS (S2 https WARN on loopback only); page check NOT EXECUTED in sandbox — full Stage One PASS not claimed. See docs/STAGE_ONE_FINAL_VERDICT.md.

QA/QC 2026-12-26: `docs/QA_QC_2026-12-26.md` (119 assertions re-run, version sync, screenshots, video). Historical 2026-12-23 evidence in `docs/QA-EVIDENCE-2026-12-23.md`.
