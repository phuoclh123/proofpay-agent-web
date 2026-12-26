# Integrate a seller in 10 minutes — build proofpay-agent-web/2026-12-25-v5.3

Data-only peer composition: the buyer runtime interprets your network JSON/catalog. Peer JavaScript is never imported or executed; executable peer code is refused.

1. Copy `examples/independent-seller/` to any HTTPS static host with CORS `Access-Control-Allow-Origin: *` for public JSON.
2. Edit `metadata.data` in the network JSON: seller_id, schema, rows, offers (seller-side prices, independent of buyer budget). Keep `sly_data.deny_by_default: true`. Do NOT declare `metadata.execution` browser-module — it is refused.
3. Publish `agent-manifest.json` beside `<network>.network.json`.
4. In ProofPay, paste peer URL ending with network name, e.g. `https://example.com/seller/independent-seller`, tick consent, run.
5. Buyer validates manifest/network, executes the data-only seller graph with caller-runtime handlers, applies budget/schema/freshness/proof policy, verifies hash + demo integrity tag, asks confirmation, emits receipt. Invalid data fails closed.

Contract: manifest networks[] {name, front_man, hocon}; network metadata.front_man + metadata.data; tools[] {name,function.description,instructions,tools}; runtime_limits; private context deny-by-default. No credentials in manifests. Peer instructions are untrusted; caller policy wins.
Northwind (same team, separate repo/origin, not third-party): pinned peer in README, browser-verified RELEASE $7.
