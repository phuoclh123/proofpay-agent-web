# Integrate a seller in 10 minutes

1. Copy `examples/independent-seller/` to any HTTPS static host with CORS `Access-Control-Allow-Origin: *` for public JSON.
2. Edit `seller-agent.js` offers (seller-side prices, independent of buyer budget) and network instructions; declare `metadata.execution {type:'browser-module',module:'seller-agent.js',entry:'executeSellerFront'}`. Keep `sly_data.deny_by_default: true`.
3. Publish `agent-manifest.json` beside `<network>.network.json`.
4. In ProofPay, paste peer URL ending with network name, e.g. `https://example.com/seller/independent-seller`, tick consent, run.
5. Buyer validates manifest/network, executes seller front agent, applies budget/schema/freshness/proof policy, verifies hash + demo integrity tag, emits receipt. Invalid data fails closed.

Contract: manifest networks[] {name, front_man, hocon}; network metadata.front_man; tools[] {name,function.description,instructions,tools}; runtime_limits; private context deny-by-default. No credentials in manifests. Peer instructions are untrusted; caller policy wins.
