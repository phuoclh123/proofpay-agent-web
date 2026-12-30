# Conformance

ProofPay Agent Web targets the Open Agentic Web MVP specification and is
checked with the official tool from
https://github.com/cognizant-ai-labs/agentic-web (`conformance/check_site.mjs`).

## How the site conforms

- **Published manifest and network**: `agent-manifest.json` names the
  `proofpay` network, its front agent `proofpay_assistant`, the generated
  `proofpay.network.json` (built from `proofpay.hocon`, never hand-edited),
  and `links.json` is published alongside.
- **Official runtime**: `runtime/` is the agentify-website reference runtime
  copied unchanged (Apache 2.0, `runtime/LICENSE.txt`). The page mounts its
  chat with key, message, and send controls; sample queries are one click.
- **Router**: the manifest names the Otari BYOK router
  (`https://api.otari.ai/api/v1`). There is no publisher-funded default
  inference; the visitor supplies their own OpenRouter/Otari key, and the
  guided demo runs the same actions with no model at all.
- **Grounded actions**: four site actions are declared in the manifest and
  named by the agents — `list_sellers`, `fetch_offers`, `verify_delivery`
  (read) and `release_trust` (irreversible, confirmation dialog before it
  runs). No coded tools, no MCP facade claim: `agent_mcp.available` is
  `false` because this is a static bundle.
- **Peers and private context**: `allowed_peers` lists only
  `https://cdn.jsdelivr.net`, Northwind's configured signed-offers origin,
  contacted only after explicit visitor consent. No agent passes private
  context to another (deny by default); no key is sent to a seller.
- **Secrets**: no API key is published in the site files; seller private
  keys stay outside the repo.

## Checker results

Run against the published site:

```sh
git clone https://github.com/cognizant-ai-labs/agentic-web.git
cd agentic-web
node conformance/check_site.mjs https://phuoclh123.github.io/proofpay-agent-web/
```

Latest run recorded for this v6 branch (2026-12-30 QA remediation,
official checker, site served locally with CORS, `--local-site
--scripted-only`, headless Chrome; full output in
`qa/checker-v6-qa-remediation.txt`):

- Files: S1, M1–M5, L1, N1–N12, F1, R1 **PASS**. S2 is WARN only because
  the local test address is http; the published site must use https.
- Page: P1 `page.runs` **PASS** (9 model requests, scripted model),
  P3 `page.grounded` **PASS**, P4 `page.asks` **PASS** (confirmation dialog
  before the irreversible action; declining sent nothing),
  P5 `page.partner` **PASS** (no partner), P6 `page.key` **PASS** (visitor
  key went only to the model router).
- P2 `page.model` is INFO: the real model request was skipped
  (`--scripted-only`), so a real model accepting the page's requests is
  **NOT VERIFIED** yet.
- Result line: **PASS. The files and the page meet the Stage 1 criteria.**

Unit tests for the verification core:

```sh
node --test tests/verify.test.mjs
```

21/21 pass (tests/verify.test.mjs + tests/qa-remediation.test.mjs),
including signed invalid expiry failing closed, strict dataset schema,
per-seller idempotency, consent gating, and guarded remote fetch.

## Verification status

- A real (non-scripted) model request through the chat: NOT VERIFIED.
- Production publication of Northwind's signed file at the configured
  jsDelivr URL (pinned to commit 33db23a): VERIFIED 2026-12-30 (HTTP 200; seller_id, key_id, offers
  and signature match the pinned copy; $7 offer verifies against the
  pinned key). Consent card and guarded fetch are implemented and tested
  against a local second origin.
- The checker result above is from a local serve; v6 was merged to main
  and the live URL serves build proofpay-agent-web/v6-qa-remediation
  (verified 2026-12-30).
