// Spustí appku z lokálneho servera s podvrhnutými dátami (bez siete), pre axe a vizuálne porovnanie.
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {extname, join, normalize} from "node:path";
// VISUAL_ROOT: iný priečinok appky (napr. vetva main na porovnanie)
const ROOT = process.env.VISUAL_ROOT || new URL("../", import.meta.url).pathname;
const TYPES = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".woff": "font/woff", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json"};
export async function startApp({time = Date.parse("2026-12-01T12:00:00Z"), viewport = {width: 390, height: 844}, motion = "reduce", scale = 1} = {}) {
  const srv = createServer(async (req, res) => {
    const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^\/+/, "") || "index.html";
    try { const body = await readFile(join(ROOT, p)); res.writeHead(200, {"content-type": TYPES[extname(p)] || "application/octet-stream"}); res.end(body); }
    catch (e) { res.writeHead(404); res.end(); }
  });
  await new Promise(r => srv.listen(0, r));
  const port = srv.address().port, browser = await chromium.launch();
  const ctx = await browser.newContext({viewport, deviceScaleFactor: scale, isMobile: true, hasTouch: true, reducedMotion: motion,
    geolocation: {latitude: 48.15, longitude: 17.11}, permissions: ["geolocation"], serviceWorkers: "block", locale: "sk-SK", timezoneId: "Europe/Bratislava"});
  await ctx.addInitScript(() => { localStorage.setItem("ctl_onb", "1"); localStorage.setItem("ctl_kid", "false"); localStorage.setItem("ctl_pushAsked", "true"); });
  const types = ["B738", "A320", "A21N", "B77W", "A388", "E190", "AT76", "B789", "C172", "F16"], ac = [];
  types.forEach((t, k) => { const an = k * 0.7, d = 4 + k * 9; ac.push({hex: (0x4ca100 + k).toString(16), flight: "TST" + k + " ", t, lat: 48.15 + d / 111 * Math.cos(an), lon: 17.11 + d / 74 * Math.sin(an), gs: 420, track: (k * 47) % 360, alt_baro: 30000 + k * 300, alt_geom: 30500 + k * 300}); });
  await ctx.route("**/*", r => {
    const u = r.request().url(), h = {"access-control-allow-origin": "*"};
    if (u.startsWith(`http://localhost:${port}`)) return r.continue();
    const json = b => r.fulfill({status: 200, contentType: "application/json", headers: h, body: JSON.stringify(b)});
    if (u.includes("/api/planes") || u.includes("/v2/")) return json({ac, now: time, src: "sky", state: "live"});
    if (u.includes("/api/hello")) return json({tok: "t", pid: "p", fk: "k", epoch: 0});
    if (u.includes("/api/sky")) return json({now: time, towns: [], teamsTop: [], kraje: [], planes: {}, friends: {}, mailsIn: [], mailsOut: [], mailOn: {}, flags: {}});
    return json({ok: true});
  });
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.clock.install({time});
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => typeof S !== "undefined" && S.loaded, null, {timeout: 30000}).catch(() => {});
  await page.waitForTimeout(1500);
  return {page, errors, close: async () => { await browser.close(); srv.close(); }};
}
// zbierka s pár kartičkami, aby bol Hangár „plný“ a nováčikovský režim vypnutý
export async function fillCollection(page) {
  await page.evaluate(() => { ["B738", "A320", "A21N", "B77W", "E190"].forEach((t, i) => COL.types[t] = {n: 1 + i % 2, first: 1796000000000 - i * 864e5}); COL.n = 7; COL.pts = 120; LS.set("ctl_col", COL); if (typeof newbieApply === "function") newbieApply(); if (typeof renderCol === "function") renderCol(); });
}
