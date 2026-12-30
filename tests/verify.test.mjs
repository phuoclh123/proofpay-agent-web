import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { verifySignedOffer, canonical, sha256Hex } from "../verify.mjs";

const trusted = JSON.parse(await readFile(new URL("../trusted-sellers.json", import.meta.url), "utf8"));
const signed = JSON.parse(await readFile(new URL("../sellers/proofpay-seller/offers.signed.json", import.meta.url), "utf8"));
const northwind = JSON.parse(await readFile(new URL("../sellers/northwind-seller/offers.signed.json", import.meta.url), "utf8"));
const check = (s, offer, budget = 10, seller = "proofpay-seller", trust = trusted) =>
  verifySignedOffer(s, trust, { seller_id: seller, offer_id: offer, budget_usd: budget });

test("valid signed offer verifies", async () => {
  const v = await check(signed, "proofpay-fresh-9");
  assert.equal(v.ok, true); assert.equal(v.offer.price_usd, 9);
});
test("northwind $7 verifies, $12 over budget, $3 expired", async () => {
  assert.equal((await check(northwind, "northwind-fresh-7", 10, "northwind-seller")).ok, true);
  assert.match((await check(northwind, "northwind-premium-12", 10, "northwind-seller")).reason, /over the \$10 budget/);
  assert.match((await check(northwind, "northwind-stale-3", 10, "northwind-seller")).reason, /expired/);
});
test("tampered dataset row blocked by signature", async () => {
  const c = structuredClone(signed); c.payload.dataset.rows[0].price_usd = 1;
  const v = await check(c, "proofpay-fresh-9");
  assert.equal(v.decision, "BLOCKED"); assert.match(v.reason, /Signature does not match/);
});
test("tampered price blocked by signature", async () => {
  const c = structuredClone(signed); c.payload.offers[2].price_usd = 1;
  assert.match((await check(c, "proofpay-fresh-9")).reason, /Signature does not match/);
});
test("wrong pinned key blocked", async () => {
  const trust = structuredClone(trusted);
  trust[0].public_key_jwk = trusted[1].public_key_jwk; // northwind key pinned for proofpay
  assert.match((await check(signed, "proofpay-fresh-9", 10, "proofpay-seller", trust)).reason, /Signature does not match/);
});
test("unknown seller blocked", async () => {
  assert.match((await check(signed, "proofpay-fresh-9", 10, "evil-seller")).reason, /Unknown seller/);
});
test("seller_id swap blocked", async () => {
  const c = structuredClone(signed); c.payload.seller_id = "northwind-seller";
  const v = await check(c, "proofpay-fresh-9");
  assert.equal(v.ok, false);
});
test("expired and over-budget rejected with reasons", async () => {
  assert.match((await check(signed, "proofpay-stale-3")).reason, /expired/);
  assert.match((await check(signed, "proofpay-premium-15")).reason, /over the \$10 budget/);
  assert.match((await check(signed, "proofpay-fresh-9", 1)).reason, /over the \$1 budget/);
});
test("missing signature blocked", async () => {
  const c = structuredClone(signed); delete c.signature;
  assert.match((await check(c, "proofpay-fresh-9")).reason, /Missing signature/);
});
test("garbage price cannot pass even if hash recomputed", async () => {
  const c = structuredClone(signed); c.payload.offers[2].price_usd = -1;
  assert.equal((await check(c, "proofpay-fresh-9")).ok, false);
});
test("dataset hash in payload matches canonical dataset", async () => {
  assert.equal(await sha256Hex(canonical(signed.payload.dataset)), signed.payload.dataset_sha256);
});

test("release re-verifies, is idempotent, unverified blocked", async () => {
  const { releaseOffer, verifyOffer, grantPeerConsent } = await import("../site-actions.js");
  grantPeerConsent("northwind-seller");
  assert.equal((await releaseOffer("proofpay-seller", "proofpay-stale-3", 10)).ok, false);
  const first = await releaseOffer("proofpay-seller", "proofpay-fresh-9", 10);
  assert.equal(first.decision, "RELEASED"); assert.equal(first.receipt.settlement, "NOT_IMPLEMENTED");
  const second = await releaseOffer("proofpay-seller", "proofpay-fresh-9", 10);
  assert.equal(second.duplicate, true);
  assert.equal((await verifyOffer("northwind-seller", "northwind-fresh-7", 10)).ok, true);
});
