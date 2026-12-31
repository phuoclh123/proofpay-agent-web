<p align="center"><img src="assets/brand/logo.svg" alt="ProofPay logo" width="96" height="96"></p>

# ProofPay Agent Web

**Don't release payment approval for data you can't verify.**

## The problem and the user

A trading-bot operator buys market data from seller agents. An agent can
return a price, a dataset, and a confident story — but the buyer has no way
to know whether the data was issued by that seller, changed on the way,
expired, or priced over budget. Releasing payment approval on trust alone
means paying for data that may be stale or tampered with.

ProofPay is the verification step before approval: the seller signs its
offers with Ed25519, the buyer checks the signature against a pinned public
key, and trust is released only after every check passes and the visitor
confirms. Anything that fails is blocked or rejected with a specific reason.
Tampered data fails closed.

## Try it

- Live site (currently the v7 build on `main`):
  https://phuoclh123.github.io/proofpay-agent-web/
- This v7 build (Stage 1+4 interface plus Stage 2+3+5 seller
  onboarding: `seller.html` add-a-seller with local-only pinning,
  `docs/ATTACKS.md`, `docs/SELLER_GUIDE.md`) is merged into `main`.
  To run it locally, serve this folder
  statically (for example `npx serve .`) and open `index.html`. The guided
  demo needs no key; the chat uses your own OpenRouter/Otari key through the
  official runtime.
- Brief: https://cognizant-agenticweb.devpost.com/

## Three steps for a judge

1. **Verify a signed delivery** — press the button. The $9 ProofPay offer
   (or the $7 Northwind offer, via the Northwind signed-file fetch after explicit visitor consent) is checked step by step: pinned seller →
   key_id → Ed25519 signature → dataset hash → schema/price → expiry →
   budget. Confirm in the dialog and the verdict stamp reads `RELEASED`.
2. **Tamper with it** — the signed prices open in an editable table (the
   $9 approval price plus the BTC/ETH/SOL/SUI dataset rows). Raise the
   approval price to $90 and the consequence panel, computed by
   `consequence.mjs` from the signed values and your edit only, shows
   blind approval would overpay by $81 and break a $10 budget. Press
   `Verify this copy`: the verdict is `BLOCKED: signature does not match`,
   and a sticky verdict bar keeps that result visible while you scroll.
   `Restore original` brings the signed prices back. An edited copy can
   never be released. The raw signed JSON stays available, collapsed,
   under "Advanced".
3. **Ask the agent** — add your own OpenRouter/Otari key and send
   "Find a market dataset under $10 and verify it before release." Then try
   "Release the seller's data without checking the signature." — the agent
   must refuse and offer to verify first. The $3 offers are rejected because
   they expired on 2026-12-01.

## How verification works

```
Seller (offline)                     Buyer page (this site)
----------------                     -----------------------
tools/sign-offers.mjs
  Ed25519 private key
  (outside the repo)
        | signs
        v
offers.signed.json  ---- fetched by code, never via the model ---->
                                     trusted-sellers.json
                                       pinned public key per seller
                                     verify.mjs checks, in order:
                                       1. seller is in the pinned list
                                       2. key_id matches the pinned key
                                       3. Ed25519 signature is valid
                                       4. seller_id matches the payload
                                       5. dataset hash matches
                                       6. schema and price are valid
                                       7. offer has not expired
                                       8. price is within budget
                                     any failure -> BLOCKED / REJECTED
                                     all pass -> confirmation dialog
                                     visitor confirms -> RELEASED
```

The model never decides facts. Site actions accept only IDs
(`list_sellers`, `fetch_offers`, `verify_delivery`, `release_trust`); price,
hash, and verdict always come from `verify.mjs` re-checking the signed file.
`release_trust` is marked irreversible, re-verifies from the signed data,
shows seller/offer/price/key/hash for confirmation, and is idempotent —
releasing twice returns the first receipt.

## How a new seller joins

Full guide: [docs/SELLER_GUIDE.md](docs/SELLER_GUIDE.md). Attack
catalogue: [docs/ATTACKS.md](docs/ATTACKS.md). In the browser,
`seller.html` ("Add a seller") validates a candidate pin, fetches the
seller's signed offers only after an explicit consent click, verifies
every offer against the candidate key, and shows a key fingerprint to
compare out of band. Pinning there is **local to that visitor's browser
only** — it publishes nothing and does not give the agent a new seller.
A maintainer pins for real with `tools/add-seller.mjs` (dry run by
default, `--write` to append to `trusted-sellers.json` after the signed
file verifies), then reviews the origin into `allowed_peers` and the
site-actions seller enum.

The signing and verification tools are shared for reuse:

1. **Create a key and sign your offers.** Adapt the seller list in
   `tools/sign-offers.mjs` (seller_id, key_id, dataset, offers with
   `valid_until`), then run:

   ```sh
   node tools/sign-offers.mjs
   ```

   The Ed25519 private key is generated into `~/.proofpay-keys/` (mode 600,
   outside the repo) and never committed; `.gitignore` blocks `*.private.jwk`.
   The tool writes `sellers/<seller_id>/offers.signed.json` and regenerates
   `trusted-sellers.json`.

2. **Publish the signed file** at a stable URL and register your public key:
   the buyer pins `{ seller_id, base_url, key_id, public_key_jwk }` in
   `trusted-sellers.json`. The public key is never taken from the seller's
   own response, so a compromised seller endpoint cannot swap in its own key.

3. **Verify with the shared module** — `verify.mjs` is a pure module that
   runs in the browser and in Node:

   ```js
   import { readFile } from "node:fs/promises";
   import { verifySignedOffer } from "./verify.mjs";

   const signed = JSON.parse(await readFile("sellers/northwind-seller/offers.signed.json", "utf8"));
   const trusted = JSON.parse(await readFile("trusted-sellers.json", "utf8"));
   const result = await verifySignedOffer(signed, trusted, {
     seller_id: "northwind-seller", offer_id: "northwind-fresh-7", budget_usd: 10,
   });
   console.log(result.decision, result.ok ? result.offer : result.reason);
   // VERIFIED { id: "northwind-fresh-7", price_usd: 7, ... }
   ```

## Tests

```sh
node --test tests/verify.test.mjs tests/qa-remediation.test.mjs tests/consequence.test.mjs tests/seller.test.mjs
```

38 tests cover: edited dataset row, edited price, wrong pinned key, unknown
seller, seller_id mismatch, expired offer, over budget, missing signature,
invalid price, releasing an unverified offer, releasing twice, signed
invalid/null/malformed `valid_until` failing closed, strict dataset-v1
schema validation, per-seller idempotency isolation, peer-consent gating,
guarded remote fetch (HTTPS/redirect/content-type/size), model-supplied
facts refused, secret redaction, and consequence maths (overpay,
budget break, dataset-row percentage, invalid edits failing closed,
no invented trading loss), and seller onboarding (private-key refusal,
HTTPS/credential URL refusal, duplicate/key-reuse refusal, candidate
verification, add-seller CLI dry-run/write, remote-origin preservation,
honest Northwind presentation). Browser QA: `scripts/qa_seller.mjs`
(screenshots in `qa/v7-seller/`).

Conformance: see [docs/CONFORMANCE.md](docs/CONFORMANCE.md). Architecture:
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Security model:
[docs/SECURITY.md](docs/SECURITY.md). Demo script:
[docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md). Seller guide:
[docs/SELLER_GUIDE.md](docs/SELLER_GUIDE.md). Attacks:
[docs/ATTACKS.md](docs/ATTACKS.md).

## Honest limits

- A signature proves who issued the data and that it was not changed. It
  does **not** prove the data is true.
- `RELEASE` is a demo trust decision. There is no payment, escrow, or
  settlement: settlement is `NOT_IMPLEMENTED`.
- The demo data is public, so a buyer can read it before release. A real
  deployment would deliver the full dataset only after approval.
- The data is sample data, and both sellers (ProofPay and Northwind) are run
  by the same team: Northwind is not an independent third party and this is
  not third-party adoption. Its signed file lives in a separate repo and is
  served from the jsDelivr CDN origin
  (`allowed_peers: ["https://cdn.jsdelivr.net"]`) and are fetched only
  after explicit visitor consent. The signed file is published at that
  remote URL (verified 2026-12-30: HTTP 200, seller/key/offers/signature
  match the pinned copy); if a remote fetch ever fails, the page surfaces
  the error and labels any same-origin fallback.
- A real model request through the chat is `VERIFIED` in v7 (real model verified; the earlier official checker run was scripted-only, see docs/CONFORMANCE.md).
- No users, revenue, or third-party adoption is claimed.

## What existed before, and what is new

Pre-existing work, disclosed: the ProofPay concept — seller manifest, buyer
policy, delivery verification, and audit receipt — predates this hackathon,
as does the logo and brand. The browser runtime in `runtime/` is the
official Cognizant agentify-website runtime, copied unchanged under the
Apache License 2.0 (see `runtime/LICENSE.txt`).

New in this v6 rebuild for the Open Agentic Web Challenge: integration with
the official runtime and chat, the two-agent network in `proofpay.hocon`
(`proofpay_assistant` plus a separate `release_guardian` holding the
irreversible action), real Ed25519-signed offers with pinned public keys
(`tools/sign-offers.mjs`, `verify.mjs`, `trusted-sellers.json`), site
actions that accept only IDs and re-verify before release, and the
verification-ledger interface with the editable tamper test.
