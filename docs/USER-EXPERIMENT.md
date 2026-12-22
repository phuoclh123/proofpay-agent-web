# User experiment — protocol, internal pilot, invitation

## Honest status (22/12/2026)

- **Real external users tested: 0.** No user/revenue claim is made anywhere.
- Internal pilot below was run by the team/script to validate the protocol.
  It is **not** user evidence and must not be presented as such.
- 68 automated demo transactions (`data/automated-transactions-68.json`) are
  script-executed demo transactions — not users, not revenue, no real money.

## Protocol for real participants (target n=5)

Task (same for everyone, no coaching): “Find a fresh dataset-v1 under $10 from
an agent seller, decide whether to accept, and explain the receipt.”
Steps: open live site → tick consent → run success scenario → run reject
scenario → run tampered-proof scenario → paste the Northwind cross-origin peer
URL and run again → explain in own words why trust was released/blocked.

Record per participant (CSV, `scripts/impact_experiment.mjs` summarises):
`participant,seconds,clicks,success,understood_receipt,integrated_from_readme`
Report exact n, raw table and failures. Do not round up, do not drop failures.

## Internal pilot (team-run, NOT user evidence)

Run 22/12/2026 by script/headless Chromium as protocol rehearsal:
68 automated transactions completed (see `docs/AUTOMATED-TRANSACTIONS.md` for
decision/seller statistics). Purpose: verify every scenario path a participant
will touch works end-to-end before inviting anyone. Comprehension and
integration-from-README remain **not tested** until real participants run.

## Invitation for real participants (copy-paste)

> Hi — I'm testing ProofPay Agent Web, a browser demo where a buyer agent
> discovers a seller agent, checks its offer against a budget policy, verifies
> delivery proof, and issues an audit receipt:
> https://phuoclh123.github.io/proofpay-agent-web/
> It takes ~5 minutes, no sign-up, no API key, no wallet. Please try the three
> scenarios (tick consent first), then paste this external seller peer URL and
> run once more:
> https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@main/northwind-seller
> Then tell me: (1) how long it took, (2) did the receipt make sense,
> (3) what confused you. Honest negative feedback is the most useful kind.

Feedback form (no account needed): reply to the invitation message, or open a
GitHub issue: https://github.com/phuoclh123/proofpay-agent-web/issues/new
with title `User experiment feedback` and the three answers above.
