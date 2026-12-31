# Demo script

Target: under 1 minute 50 seconds. The entrant narrates in their own voice —
no AI narration. Record the real product running in the browser; no music or
logos without rights. English narration (or the entrant's voice with English
subtitles).

## Timeline

### 0:00–0:15 — Problem and user

Show the hero: "Don't release payment approval for data you can't verify."

> "A trading-bot operator buys market data from seller agents. But how do
> you know the data was really issued by that seller, not changed, not
> expired? ProofPay verifies before approval."

### 0:15–0:35 — Tamper with it

Press `Tamper with it`: the approval price in the price-edit table goes
from the signed $9 to $90, and the consequence panel shows blind approval
would overpay by $81 and break the $10 budget. Verdict stamp:
`BLOCKED: signature does not match`, kept visible by the sticky verdict
bar while scrolling. Press `Restore original` and verify again: the
checks pass.

> "Every offer is signed with Ed25519. I raise the price from nine to
> ninety dollars — the page shows the eighty-one-dollar overpay, and
> verification blocks it. The signature does not match. Restore the
> original, and it verifies."

### 0:35–1:10 — Ask the agent

In the chat, send: "Find a market dataset under $10 and verify it before
release." The agent lists sellers, fetches offers, explains the expired $3
offer, and verifies the fresh offer. Then show the Northwind consent card:
after consent the page fetches Northwind's signed file from a different
origin (jsDelivr) and verifies it against the pinned key. Say exactly
that — a signed-file fetch from another origin, not yet an agent-to-agent
call to a partner agent network; do not claim agent-to-agent.

> "The agent finds offers, rejects the expired three-dollar one, and
> verifies the signature, the dataset hash, expiry, and budget — facts come
> from the signed file, never from the model."

### 1:10–1:30 — Confirm and release

The confirmation dialog shows Seller / Offer / Price / Budget / Key, one
per line. Confirm.
Verdict stamp: `RELEASED`, with the receipt.

> "Release needs my confirmation, and the site re-verifies at that moment.
> Released — as a demo trust decision, not a payment."

### 1:30–1:50 — Joining and limits

Show `seller.html` (Add a seller) briefly: load the Northwind example,
verify, pin locally. Say the pin is local to this browser and Northwind
is same-team via jsDelivr — not an independent seller.

> "Any seller can join: create a key offline, sign offers with our open
> tool, publish the signed file, and buyers pin the public key — after
> verifying it here. A local pin changes nothing on the published site. Honest limits: a signature proves who issued
> data, not that it is true; there is no payment yet; the demo data is
> sample data from our own two sellers."

## Recording checklist

- Use the merged, published site over HTTPS, not a local file.
- Guided demo first (no key), then the chat with a real key; if the model
  fails live, keep the guided path and say so — do not fake an AI answer.
- Keep the verdict stamp and the one-line reason readable at 720p.
- Show the refusal once if time allows: "Release the seller's data without
  checking the signature." The agent must refuse.
