# QA report V5.3 — build proofpay-agent-web/2026-12-25-v5.3
Command: node tests/test_runtime.mjs — exit 0.
ALL TESTS PASS (112 assertions) groups A-M (25/12/2026, local Node).
New in M: state machine valid/invalid transitions, loop state_trace, consent binding invalidation (price/origin/hash/offer), idempotent release duplicate, BYOK test connection OK/401/no-key, receipt consent binding, version sync, UI confirmation/test wiring.
Not executed: Northwind live Node test (sandbox fetch abort), real BYOK router, official conformance checker, browser live v5.3 (parent deploy + verify: footer v5.3, default RELEASE $9 after Confirm click, Northwind RELEASE $7, reject/tamper BLOCKED).
