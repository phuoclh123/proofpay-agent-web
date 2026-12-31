// consequence.mjs tests (v7): numbers derive only from the real signed
// file plus the visitor's edit. No invented loss figures.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { consequenceOf, diffPrices, fmtUsd, fmtPct } from "../consequence.mjs";

const signed = JSON.parse(await readFile(
  new URL("../sellers/proofpay-seller/offers.signed.json", import.meta.url), "utf8"));
const FRESH = "proofpay-fresh-9";
const clone = () => structuredClone(signed);

test("unchanged copy: no changes, no overpay, preview labelled", () => {
  const c = consequenceOf({ original: signed, edited: clone(), offerId: FRESH, budgetUsd: 10 });
  assert.equal(c.changed, false);
  assert.equal(c.changes.length, 0);
  assert.equal(c.overpay_usd, 0);
  assert.equal(c.signed_offer_price_usd, 9);
  assert.equal(c.decision, "UNCHANGED");
  assert.equal(c.preview, true);
  assert.equal(c.releasable, false); // preview alone never releases
});

test("offer price 9 -> 90: overpay $81, +900%, breaks $10 budget", () => {
  const edited = clone();
  edited.payload.offers.find(o => o.id === FRESH).price_usd = 90;
  const c = consequenceOf({ original: signed, edited, offerId: FRESH, budgetUsd: 10 });
  assert.equal(c.changed, true);
  assert.equal(c.offer_delta_usd, 81);
  assert.equal(c.overpay_usd, 81);
  assert.equal(c.breaks_budget, true);
  assert.match(c.headline, /overpay by \$81\.00/);
  assert.ok(c.lines.some(l => l.includes("$90.00") && l.includes("$9.00") && l.includes("+900.00%")));
  assert.equal(c.decision, "BLOCKED");
});

test("offer price lowered 9 -> 1: still blocked, overpay stays 0", () => {
  const edited = clone();
  edited.payload.offers.find(o => o.id === FRESH).price_usd = 1;
  const c = consequenceOf({ original: signed, edited, offerId: FRESH, budgetUsd: 10 });
  assert.equal(c.changed, true);
  assert.equal(c.offer_delta_usd, -8);
  assert.equal(c.overpay_usd, 0);
  assert.equal(c.breaks_budget, false);
  assert.ok(c.lines.some(l => l.includes("never agreed")));
});

test("dataset row edit: false price + pct, money impact not estimated", () => {
  const edited = clone();
  const btc = edited.payload.dataset.rows.find(r => r.symbol === "BTC");
  btc.price_usd = 97412.5 * 1.1;
  const c = consequenceOf({ original: signed, edited, offerId: FRESH, budgetUsd: 10 });
  assert.equal(c.changes.length, 1);
  assert.equal(c.worst_row.symbol, "BTC");
  assert.ok(Math.abs(c.worst_row.delta_pct - 10) < 1e-9);
  assert.ok(c.lines.some(l => l.includes("not estimated")));
  assert.equal(c.overpay_usd, 0);
});

test("invalid edited price (string / missing row) fails closed in the diff", () => {
  const edited = clone();
  edited.payload.offers.find(o => o.id === FRESH).price_usd = "9";
  edited.payload.dataset.rows = edited.payload.dataset.rows.filter(r => r.symbol !== "SUI");
  const changes = diffPrices(signed, edited, FRESH);
  assert.equal(changes.length, 2);
  assert.ok(changes.every(c => c.valid === false && c.delta === null));
  const c = consequenceOf({ original: signed, edited, offerId: FRESH, budgetUsd: 10 });
  assert.equal(c.changed, true);
  assert.equal(c.releasable, false);
});

test("real verify result passes through; changed copy is never releasable", () => {
  const edited = clone();
  edited.payload.dataset.rows[0].price_usd += 1;
  const blocked = consequenceOf({ original: signed, edited, offerId: FRESH, budgetUsd: 10,
    verifyResult: { ok: false, decision: "BLOCKED", reason: "Signature does not match" } });
  assert.equal(blocked.decision, "BLOCKED");
  assert.equal(blocked.preview, false);
  assert.equal(blocked.releasable, false);
  const ok = consequenceOf({ original: signed, edited: clone(), offerId: FRESH, budgetUsd: 10,
    verifyResult: { ok: true, decision: "VERIFIED" } });
  assert.equal(ok.releasable, true);
});

test("unknown offer / missing payloads do not throw and invent nothing", () => {
  const c = consequenceOf({ original: signed, edited: {}, offerId: "nope", budgetUsd: 10 });
  assert.equal(c.signed_offer_price_usd, null);
  assert.equal(c.overpay_usd, 0);
  assert.ok(c.changes.length >= 4); // every dataset row now missing
});

test("formatters", () => {
  assert.equal(fmtUsd(9), "$9.00");
  assert.equal(fmtUsd(97412.5), "$97,412.50");
  assert.equal(fmtUsd(-8), "-$8.00");
  assert.equal(fmtUsd("9"), "not a number");
  assert.equal(fmtPct(900), "+900.00%");
  assert.equal(fmtPct(-88.8888), "-88.89%");
});
