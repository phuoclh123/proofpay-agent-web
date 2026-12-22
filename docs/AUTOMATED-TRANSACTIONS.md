# 68 automated demo transactions — evidence log

**What this is:** 68 transactions executed by script in headless Chromium on
22/12/2026 through the real buyer runtime (`loadPeer` → `executePeer` →
policy → hash/integrity verification → audit receipt), against two sellers:

- Built-in ProofPay seller (same origin, offers $4 stale / $15 / $9 fresh)
- **Northwind Data Seller** — independent deployment in a separate repository
  (`proofpay-independent-seller`), served cross-origin with CORS
  (offers $3 stale / $12 / **$7 fresh**, own dataset). Same team as ProofPay;
  **not a third-party company**.

**What this is NOT:** real users, revenue, traction or real-money settlement.
Automated demo transactions only; sample data; deterministic policy agents.

## Results (from `data/automated-transactions-68.json`)

| Decision | Count |
|---|---:|
| RELEASE (verified delivery) | 28 |
| REJECTED (no offer in budget / policy) | 16 |
| BLOCKED (tampered proof 16 + no-consent 8) | 24 |
| **Total** | **68** |

- Per seller: 34 built-in + 34 Northwind cross-origin (30 contacted;
  4 no-consent attempts correctly never contacted the peer).
- No-consent peer contacts: **0**.
- Cross-origin RELEASEs show `northwind-seller $7.00` from the seller origin,
  proving the independent seller — not the built-in $9 seller — answered.
- Demo value released: $242 (fictional demo prices; no money moved).

## Reproduce

```bash
node scripts/run_68_transactions.mjs   # needs headless Chromium; serves buyer :18081, seller :18082
```

Harness: `tests/tx-harness.html`. Full per-transaction log with receipts:
`data/automated-transactions-68.json`.

## Live cross-origin peer

After the seller repo is published, the same flow runs live from the ProofPay
site by pasting into “External peer URL” (jsDelivr serves
`Access-Control-Allow-Origin: *`; GitHub Pages alone would be same-origin):

```
https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@main/northwind-seller
```
