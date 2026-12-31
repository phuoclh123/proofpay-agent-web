// Consequence of an edited signed copy (v7, Stage 1+4 interface).
//
// Pure module, shared by the page and tests. It never decides trust:
// verify.mjs does that. This module only answers, from the real signed
// values and the visitor's own edit, "what would blind approval have
// meant?" — every number below is derived from those two inputs.
// Nothing is estimated: a dataset-row edit reports the false price and
// its percentage move, and explicitly does not invent a trading loss,
// because no position size is known here.

const isFiniteNumber = v => typeof v === "number" && Number.isFinite(v);

export function fmtUsd(v) {
  if (!isFiniteNumber(v)) return "not a number";
  const abs = Math.abs(v);
  const text = abs >= 1000
    ? abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : abs.toFixed(2);
  return (v < 0 ? "-$" : "$") + text;
}

export function fmtPct(v) {
  if (!isFiniteNumber(v)) return "n/a";
  const sign = v > 0 ? "+" : "";
  return sign + (Math.abs(v) < 0.01 && v !== 0 ? v.toFixed(4) : v.toFixed(2)) + "%";
}

function priceChange(kind, label, signed, edited) {
  const valid = isFiniteNumber(edited);
  const delta = valid && isFiniteNumber(signed) ? edited - signed : null;
  return {
    kind,
    label,
    signed: isFiniteNumber(signed) ? signed : null,
    edited: valid ? edited : null,
    edited_raw: edited ?? null,
    valid,
    delta,
    delta_pct: delta !== null && signed !== 0 ? (delta / signed) * 100 : null,
    direction: delta === null ? "invalid" : delta > 0 ? "up" : delta < 0 ? "down" : "same",
  };
}

// Diff the price-bearing fields of an edited copy against the signed
// original: the chosen offer's price and every dataset row price.
// Returns only fields that actually differ (or became invalid).
export function diffPrices(original, edited, offerId) {
  const changes = [];
  const oPayload = original?.payload ?? {};
  const ePayload = edited?.payload ?? {};

  const signedOffer = (oPayload.offers || []).find(o => o.id === offerId);
  const editedOffer = (ePayload.offers || []).find(o => o.id === offerId);
  if (signedOffer) {
    const c = priceChange("offer_price", `Offer ${offerId} price`,
      signedOffer.price_usd, editedOffer?.price_usd);
    if (!c.valid || c.delta !== 0) changes.push({ ...c, offer_id: offerId });
  }

  const editedRows = new Map(
    (Array.isArray(ePayload.dataset?.rows) ? ePayload.dataset.rows : [])
      .filter(r => r && typeof r === "object")
      .map(r => [r.symbol, r.price_usd]));
  for (const row of oPayload.dataset?.rows || []) {
    const c = priceChange("dataset_row", `${row.symbol} dataset price`,
      row.price_usd, editedRows.get(row.symbol));
    if (!c.valid || c.delta !== 0) changes.push({ ...c, symbol: row.symbol });
  }
  return changes;
}

// Full consequence summary for the UI and the audit receipt.
// verifyResult is the real verify.mjs result for the edited copy, when
// available; without it the decision is derived from "changed or not"
// and labelled as a preview, never as a verification verdict.
export function consequenceOf({ original, edited, offerId, budgetUsd = 10, verifyResult = null } = {}) {
  const changes = diffPrices(original, edited, offerId);
  const changed = changes.length > 0;
  const offerChange = changes.find(c => c.kind === "offer_price") || null;
  const rowChanges = changes.filter(c => c.kind === "dataset_row");
  const signedOffer = (original?.payload?.offers || []).find(o => o.id === offerId) || null;
  const signedPrice = isFiniteNumber(signedOffer?.price_usd) ? signedOffer.price_usd : null;
  const editedPrice = offerChange ? offerChange.edited : signedPrice;
  const offerDelta = offerChange ? offerChange.delta : 0;
  const overpayUsd = isFiniteNumber(offerDelta) && offerDelta > 0 ? offerDelta : 0;
  const budget = isFiniteNumber(budgetUsd) && budgetUsd >= 0 ? budgetUsd : null;
  const breaksBudget = budget !== null && isFiniteNumber(editedPrice)
    && editedPrice > budget && !(signedPrice !== null && signedPrice > budget);
  const worstRow = rowChanges
    .filter(c => isFiniteNumber(c.delta_pct))
    .sort((a, b) => Math.abs(b.delta_pct) - Math.abs(a.delta_pct))[0] || null;

  const decision = verifyResult?.decision
    ?? (changed ? "BLOCKED" : "UNCHANGED");
  const releasable = Boolean(verifyResult?.ok) && !changed;

  const lines = [];
  if (!changed) {
    lines.push("No signed price was changed, so this copy still matches what the seller signed.");
  }
  if (offerChange) {
    if (!offerChange.valid) {
      lines.push(`Offer price was replaced with ${JSON.stringify(offerChange.edited_raw)} — not a usable price. Blind approval would have no valid amount to approve.`);
    } else if (offerDelta > 0) {
      lines.push(`Blind approval would approve ${fmtUsd(editedPrice)} instead of the signed ${fmtUsd(signedPrice)} — ${fmtUsd(overpayUsd)} more (${fmtPct(offerChange.delta_pct)}) than the seller signed for.`);
    } else if (offerDelta < 0) {
      lines.push(`Offer price was lowered from the signed ${fmtUsd(signedPrice)} to ${fmtUsd(editedPrice)} (${fmtPct(offerChange.delta_pct)}). Cheaper is still not signed: the seller never agreed to this price.`);
    }
    if (breaksBudget) {
      lines.push(`The edited price also breaks your ${fmtUsd(budget)} budget, which the signed price respected.`);
    }
  }
  for (const c of rowChanges) {
    if (!c.valid) {
      lines.push(`${c.symbol} price was replaced with ${JSON.stringify(c.edited_raw)} — a trading bot reading this copy would have no valid ${c.symbol} price.`);
    } else {
      lines.push(`${c.symbol} would read ${fmtUsd(c.edited)} instead of the signed ${fmtUsd(c.signed)} (${fmtPct(c.delta_pct)}). Any bot decision from this copy would use a price the seller never signed; the money impact depends on position size, which is not known here, so it is not estimated.`);
    }
  }
  if (changed) {
    lines.push(verifyResult
      ? "ProofPay blocks this copy before approval: the Ed25519 signature no longer matches, and release always re-reads the original signed file."
      : "Press \"Verify this copy\": the Ed25519 signature cannot match an edited copy, and release always re-reads the original signed file.");
  }

  return {
    decision,
    preview: !verifyResult,
    changed,
    releasable,
    changes,
    signed_offer_price_usd: signedPrice,
    edited_offer_price_usd: editedPrice,
    offer_delta_usd: offerDelta,
    overpay_usd: overpayUsd,
    budget_usd: budget,
    breaks_budget: breaksBudget,
    worst_row: worstRow
      ? { symbol: worstRow.symbol, signed: worstRow.signed, edited: worstRow.edited, delta_pct: worstRow.delta_pct }
      : null,
    headline: !changed
      ? "Nothing changed — the copy matches the signed prices."
      : offerChange?.valid && overpayUsd > 0
        ? `${verifyResult ? "Blocked edit" : "Edited copy"}: blind approval would overpay by ${fmtUsd(overpayUsd)}.`
        : `${verifyResult ? "Blocked edit" : "Edited copy"}: this copy is not what the seller signed.`,
    lines,
  };
}
