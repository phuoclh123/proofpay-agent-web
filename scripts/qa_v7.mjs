// v7 QA (Stage 1+4 interface): serve locally, drive headless Chrome
// over CDP at 1366x850 and 390x844. Captures initial (logo), price-edit
// table with consequence, BLOCKED + sticky verdict bar, confirm and
// RELEASED. Asserts logo loaded, 5 price inputs, $81 overpay
// consequence for a $9->$90 edit, sticky bar visibility, no console
// errors, no horizontal overflow. Records page height (condensed page).
// Usage: CHROME_BIN=/path/to/chrome node scripts/qa_v7.mjs
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(root, "qa", "v7");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".md": "text/markdown", ".txt": "text/plain" };

const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = normalize(join(root, p));
    if (!file.startsWith(root)) throw new Error("outside root");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream",
      "access-control-allow-origin": "*" });
    res.end(body);
  } catch { res.writeHead(404, { "access-control-allow-origin": "*" }); res.end("not found"); }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const base = `http://127.0.0.1:${port}/`;

const chromeBin = process.env.CHROME_BIN || "chromium";
const chrome = spawn(chromeBin, ["--headless", "--disable-gpu", "--no-sandbox",
  "--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1",
  "--user-data-dir=/tmp/proofpay-v7-profile", "about:blank"],
  { stdio: ["ignore", "pipe", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = "";
  chrome.stderr.on("data", d => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) resolve(m[1]);
  });
  chrome.on("exit", c => reject(new Error("chrome exited " + c + " " + buf.slice(-400))));
  setTimeout(() => reject(new Error("chrome start timeout " + buf.slice(-400))), 20000);
});
// Browser-level WS: create a target, then talk to its session.
const browser = new WebSocket(wsUrl);
await new Promise(r => browser.addEventListener("open", r, { once: true }));
let seq = 0; const pending = new Map(); const listeners = [];
browser.addEventListener("message", e => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else listeners.forEach(fn => fn(msg));
});
const send = (method, params = {}, sessionId) => new Promise(resolve => {
  const id = ++seq; pending.set(id, resolve);
  browser.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank" });
const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
const page = (method, params) => send(method, params, sessionId);
const consoleErrors = [];
listeners.push(msg => {
  if (msg.sessionId !== sessionId) return;
  if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error")
    consoleErrors.push(msg.params.args.map(a => a.value ?? a.description ?? "").join(" "));
  if (msg.method === "Runtime.exceptionThrown")
    consoleErrors.push("exception: " + (msg.params.exceptionDetails?.text || ""));
  if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error")
    consoleErrors.push("log: " + msg.params.entry.text);
});
await page("Page.enable"); await page("Runtime.enable"); await page("Log.enable");
const evaluate = async expression => {
  const { result } = await page("Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};
const waitFor = async (expr, label, timeout = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await evaluate(`Boolean(${expr})`)) return; } catch { /* page still loading */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error("timeout waiting: " + label);
};
await mkdir(outDir, { recursive: true });
const report = { base, generated_at: new Date().toISOString(), states: [] };
async function shot(name) {
  const { result } = await page("Page.captureScreenshot", { format: "png" });
  await writeFile(join(outDir, name + ".png"), Buffer.from(result.data, "base64"));
  const info = await evaluate(`({ stamp: document.getElementById('stampText').textContent,
    reason: document.getElementById('verdictReason').textContent,
    overflow: document.documentElement.scrollWidth - innerWidth,
    confirmVisible: !document.getElementById('confirmPanel').hidden })`);
  report.states.push({ name, ...info });
  console.log(name, JSON.stringify(info));
}
for (const [label, width, height] of [["desktop-1366", 1366, 850], ["mobile-390", 390, 844]]) {
  await page("Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: 1, mobile: width < 500 });
  await page("Page.navigate", { url: base });
  await waitFor(`document.querySelectorAll('#priceRows input').length === 5`, "price table load");
  await new Promise(r => setTimeout(r, 800));
  const initial = await evaluate(`({
    logoLoaded: (() => { const i = document.querySelector('.brand-logo'); return Boolean(i && i.complete && i.naturalWidth > 0); })(),
    priceInputs: document.querySelectorAll('#priceRows input').length,
    pageHeight: document.documentElement.scrollHeight,
    northwindCollapsed: !document.querySelector('#northwind details').open,
    rawJsonCollapsed: ![...document.querySelectorAll('#tamper details')].some(d => d.open),
  })`);
  report.states.push({ name: label + "-0-initial-facts", ...initial });
  console.log(label, "initial facts", JSON.stringify(initial));
  if (!initial.logoLoaded || initial.priceInputs !== 5 || !initial.northwindCollapsed || !initial.rawJsonCollapsed)
    throw new Error(label + " initial facts failed: " + JSON.stringify(initial));
  await shot(`${label}-1-initial`);
  // Edit the approval price $9 -> $90 in the table; consequence preview.
  await evaluate(`(() => {
    const input = document.querySelector('#priceRows input[data-kind="offer"]');
    input.value = 90;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('tamper').scrollIntoView({ behavior: 'instant' });
  })()`);
  await waitFor(`document.getElementById('consequenceHeadline').textContent.includes('overpay by $81.00')`, "consequence overpay");
  await new Promise(r => setTimeout(r, 300));
  await shot(`${label}-2-price-table-consequence`);
  await evaluate(`document.getElementById('verifyCopyBtn').click()`);
  await waitFor(`document.getElementById('stampText').textContent === 'BLOCKED'`, "blocked");
  // Scroll far from the verdict card: sticky verdict bar must appear.
  await evaluate(`document.getElementById('assistant').scrollIntoView({ behavior: 'instant' })`);
  await waitFor(`document.getElementById('stickyVerdict').classList.contains('show')`, "sticky verdict shows");
  const sticky = await evaluate(`({ stamp: document.getElementById('stickyStamp').textContent,
    reason: document.getElementById('stickyReason').textContent })`);
  report.states.push({ name: label + "-sticky", ...sticky });
  console.log(label, "sticky", JSON.stringify(sticky));
  if (sticky.stamp !== "BLOCKED") throw new Error(label + " sticky stamp wrong");
  await new Promise(r => setTimeout(r, 400));
  await shot(`${label}-3-blocked-sticky`);
  // Restore, then the normal verify -> confirm -> release path.
  await evaluate(`document.getElementById('restoreBtn').click()`);
  await evaluate(`scrollTo(0,0); document.getElementById('verifyBtn').click()`);
  await waitFor(`!document.getElementById('confirmPanel').hidden`, "confirm panel");
  await shot(`${label}-4-confirm`);
  await evaluate(`document.getElementById('confirmRelease').click()`);
  await waitFor(`document.getElementById('stampText').textContent === 'RELEASED'`, "released");
  await evaluate(width < 500 ? `document.getElementById('verdictCard').scrollIntoView({block:'center',behavior:'instant'})` : `scrollTo(0,0)`);
  await new Promise(r => setTimeout(r, 300));
  await shot(`${label}-5-released`);
}
report.console_errors = consoleErrors;
await writeFile(join(outDir, "qa.json"), JSON.stringify(report, null, 2) + "\n");
console.log("console_errors:", JSON.stringify(consoleErrors));
chrome.kill(); server.close();
const bad = report.states.filter(s => s.overflow > 0);
if (consoleErrors.length || bad.length) { console.error("QA FAIL", { bad }); process.exit(1); }
console.log("QA PASS: v7 screenshots, logo, price table, consequence, sticky verdict, no console errors, no horizontal overflow");
