# v6 merge / publish package — STOP before merge, waiting for Le

Prepared 2026-12-30. Branch `v6`, HEAD includes QA remediation `2c1ae30`.
Nothing merged to `main`; live site still V5.3; Devpost entry untouched.

## 1. Northwind remote publication — prepared, NOT published

- File ready: `offers.signed.json` (sha256
  `12f8d472815b00a8f86e8f0a86147ccbf684a6bbc695faeafa99a3dae4bb5f62`),
  copied into the local independent-seller folder, byte-identical to
  `sellers/northwind-seller/offers.signed.json` in this repo.
- Target: root of repo `phuoclh123/proofpay-independent-seller` (main),
  served cross-origin at
  `https://cdn.jsdelivr.net/gh/phuoclh123/proofpay-independent-seller@main/offers.signed.json`
- Checked 2026-12-30: that URL returns **404** (not published yet).
- Blocker: this environment has no GitHub credential (`gh auth status`:
  not logged in), so the push must be done via Le's browser/GitHub upload
  or an approved credential flow. Do not claim cross-origin production
  until the URL returns 200 and the consent-card flow is re-tested live.
- After upload: purge/verify jsDelivr, pin the commit SHA in
  `trusted-sellers.json` `remote_base_url` if cache serves stale content,
  then update `docs/NORTHWIND_EVIDENCE.md` + Devpost draft limits.

## 2. Merge order (only after Le approves)

1. Publish Northwind file (above), verify jsDelivr 200 + CORS `*`.
2. Push branch `v6` to GitHub (needs Le browser/credential).
3. Re-run on the pushed branch: `node --test tests/verify.test.mjs tests/qa-remediation.test.mjs` (21/21 at preparation) and official checker against the live URL after merge.
4. Merge `v6` → `main` (no force push). GitHub Pages redeploys.
5. Verify live: footer/manifest build `v6-qa-remediation`, guided demo
   RELEASED, tamper BLOCKED, consent card → Northwind $7 RELEASED,
   checker P1–P6 on live HTTPS URL.
6. Only then update Devpost (draft in `docs/DEVPOST_SUBMISSION.md`),
   gallery `qa/devpost-v6/01-hero.png`, `02-released.png`,
   `03-blocked-tamper.png` (regenerated 2026-12-30, QA PASS, 0 console
   errors, no horizontal overflow; local-serve captures of exact v6 files).
7. Re-record video with Le's own voice (<1:50, script
   `docs/DEMO_SCRIPT.md`) and swap the Devpost video link.
8. Rollback: revert the merge commit on `main`; V5.3 returns. Keep live
   through judging (18/01/2027); edit deadline 23:00 VN 11/01/2027.

## 3. Still NOT VERIFIED at preparation

- Real-model BYOK end-to-end (no key; Otari credit exhausted).
- Northwind production cross-origin flow (404 above).
- Live checker page-run on the merged HTTPS site.
