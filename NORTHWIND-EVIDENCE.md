# Northwind interoperability evidence
- Peer URL (pinned commit): https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@5cda51742878075ec157b1e5df6c2667133379f4/northwind-seller
- Peer origin: https://cdn.jsdelivr.net (cross-origin vs https://phuoclh123.github.io)
- Buyer: https://phuoclh123.github.io/proofpay-agent-web/
- Request: budget USD 10, explicit consent, required_schema dataset-v1
- Response offers: northwind-stale $3 stale, northwind-premium $12 over budget, northwind-seller $7 fresh
- Receipt decision: RELEASE $7.00 northwind-seller, hash aa2ca32e247b2b74… matched proof, integrity tag pass
- Honest scope: independent deployment, same team; not a third-party company. @main jsDelivr cache may lag; pinned commit is reproducible.
