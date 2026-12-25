# Northwind interoperability V5.2
Peer (pinned): https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@5cda51742878075ec157b1e5df6c2667133379f4/northwind-seller
Origin https://cdn.jsdelivr.net vs buyer https://phuoclh123.github.io. Separate repo/deployment/origin, SAME team — not third-party adoption.
Expected from peer data: stale $3 rejected, premium $12 over budget, fresh $7 accepted at budget $10 -> RELEASE $7 (price from peer network, not hardcoded in buyer).
Real test: `node tests/test_northwind_live.mjs` (real fetch, no mock). Sandbox run 2026-12-25: NOT EXECUTED successfully — fetch aborted/timeout in sandbox network (exit 1). Browser live verification required after deploy (v5.1 browser run RELEASE $7 exec-my2mb4d7). Mock/fixture tests J/K are labeled regression only, not live evidence.
