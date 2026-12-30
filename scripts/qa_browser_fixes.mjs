// Browser tests for the 3 v6 fixes (2026-12-30):
// 1. budget_usd is not in verify_delivery/release_trust schema or guardArgs;
//    the budget is read only from the page #budget field (default 10).
// 2. index.html imports './site-actions.js' with no ?v=, so the page and the
//    agent share one module instance (shared verified/released state).
// 3. getReleaseDetails returns {refusal} when the offer is not verified or
//    already released; the confirmation always shows Price and Budget.
// Usage: CHROME_BIN=/path/to/chrome node scripts/qa_browser_fixes.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".md": "text/markdown" };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = normalize(join(root, p));
    if (!file.startsWith(root)) throw new Error("outside root");
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream",
      "access-control-allow-origin": "*" });
    res.end(await readFile(file));
  } catch { res.writeHead(404, { "access-control-allow-origin": "*" }); res.end("not found"); }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const chrome = spawn(process.env.CHROME_BIN || "chromium",
  ["--headless", "--disable-gpu", "--no-sandbox", "--remote-debugging-port=0",
   "--remote-debugging-address=127.0.0.1",
   "--user-data-dir=/tmp/proofpay-fixes-profile", "about:blank"],
  { stdio: ["ignore", "pipe", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = "";
  chrome.stderr.on("data", d => { buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) resolve(m[1]); });
  chrome.on("exit", c => reject(new Error("chrome exited " + c)));
  setTimeout(() => reject(new Error("chrome start timeout")), 20000);
});
const browser = new WebSocket(wsUrl);
await new Promise(r => browser.addEventListener("open", r, { once: true }));
let seq = 0; const pending = new Map();
browser.addEventListener("message", e => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
const send = (method, params = {}, sessionId) => new Promise(resolve => {
  const id = ++seq; pending.set(id, resolve);
  browser.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank" });
const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
const page = (method, params) => send(method, params, sessionId);
await page("Page.enable"); await page("Runtime.enable");
const evaluate = async expression => {
  const { result } = await page("Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails)
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
await page("Page.navigate", { url: base });
for (let i = 0; i < 75; i++) {
  if (await evaluate(`document.getElementById('payload')?.value.includes('proofpay-fresh-9')`)) break;
  await new Promise(r => setTimeout(r, 200));
}

const r = await evaluate(`(async () => {
  const out = {};
  const m = await import('./site-actions.js');
  const actions = {};
  m.registerActions({ register: a => actions[a.name] = a });
  // Fix 1: no budget_usd in schema; model-supplied budget refused; #budget rules.
  out.schemaHasBudget = ['verify_delivery','release_trust'].some(n =>
    'budget_usd' in actions[n].inputSchema.properties);
  document.getElementById('budget').value = '5';
  out.modelBudget = await actions.verify_delivery.execute(
    { seller_id: 'proofpay-seller', offer_id: 'proofpay-fresh-9', budget_usd: 1000 });
  out.pageBudgetVerify = await actions.verify_delivery.execute(
    { seller_id: 'proofpay-seller', offer_id: 'proofpay-fresh-9' });
  out.modelBudgetRelease = await actions.release_trust.execute(
    { seller_id: 'proofpay-seller', offer_id: 'proofpay-fresh-9', budget_usd: 1000 });
  // Fix 3a: not verified yet -> refusal.
  out.detailsUnverified = m.getReleaseDetails('proofpay-fresh-9', 'proofpay-seller');
  // Fix 2: guided demo (index.html import) verifies; this module instance
  // must see it, proving one shared module with no ?v= split.
  document.getElementById('budget').value = '10';
  document.getElementById('verifyBtn').click();
  for (let i = 0; i < 75 && document.getElementById('confirmPanel').hidden; i++)
    await new Promise(res => setTimeout(res, 200));
  out.confirmRows = [...document.querySelectorAll('#confirmText div')].map(d =>
    d.querySelector('dt').textContent + '=' + d.querySelector('dd').textContent);
  out.collapsed = [...document.querySelectorAll('details.collapse')].map(d => d.open);
  out.detailsVerified = m.getReleaseDetails('proofpay-fresh-9', 'proofpay-seller');
  document.getElementById('confirmRelease').click();
  for (let i = 0; i < 75 && document.getElementById('stampText').textContent !== 'RELEASED'; i++)
    await new Promise(res => setTimeout(res, 200));
  out.stamp = document.getElementById('stampText').textContent;
  // Fix 3b: already released -> refusal, still with Price and Budget.
  out.detailsReleased = m.getReleaseDetails('proofpay-fresh-9', 'proofpay-seller');
  return out;
})()`);

chrome.kill(); server.close();
console.log(JSON.stringify(r, null, 2));
const checks = [
  ["1 schema has no budget_usd", r.schemaHasBudget === false],
  ["1 model budget_usd refused", r.modelBudget.decision === "BLOCKED" && /budget_usd/.test(r.modelBudget.reason)],
  ["1 #budget=5 rejects $9 offer", r.pageBudgetVerify.ok === false && /budget/i.test(r.pageBudgetVerify.reason)],
  ["1 release budget_usd refused", r.modelBudgetRelease.decision === "BLOCKED"],
  ["3 unverified refusal", typeof r.detailsUnverified.refusal === "string" && /not passed verification/.test(r.detailsUnverified.refusal)],
  ["2 shared module sees guided verify", !r.detailsVerified.refusal && r.detailsVerified.Price === "$9 USD"],
  ["3 confirm rows Seller/Offer/Price/Budget/Key", JSON.stringify(r.confirmRows) ===
    JSON.stringify(["Seller=proofpay-seller","Offer=proofpay-fresh-9","Price=$9.00 USD","Budget=$10.00 USD","Key=proofpay-2027-01"])],
  ["design honest-scope + six-steps collapsed", JSON.stringify(r.collapsed) === "[false,false]"],
  ["3 details show Price and Budget", r.detailsVerified.Budget === "$10.00 USD"],
  ["guided release RELEASED", r.stamp === "RELEASED"],
  ["3 already-released refusal", /already released/.test(r.detailsReleased.refusal || "") &&
    r.detailsReleased.Price === "$9 USD" && r.detailsReleased.Budget === "$10.00 USD"],
];
let fail = 0;
for (const [name, ok] of checks) { console.log((ok ? "PASS " : "FAIL ") + name); if (!ok) fail++; }
if (fail) { console.error(`BROWSER FIXES QA FAIL: ${fail}`); process.exit(1); }
console.log("BROWSER FIXES QA PASS: 3 fixes + design, 11 checks");
