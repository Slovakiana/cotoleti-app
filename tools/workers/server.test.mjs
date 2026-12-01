// Server v skutočnom runtime Workers: Durable Object „Sky“ so SQLite, API a bezpečnostné hlavičky.
import {SELF} from "cloudflare:test";
import {describe, it, expect} from "vitest";
describe("server v prostredí Cloudflare", () => {
  it("/api/health odpovedá a ukazuje verziu aj záťaž", async () => {
    const r = await SELF.fetch("https://x/api/health");
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.version).toMatch(/^v\d+$/);
    expect(j.load).toHaveProperty("perMin");
  });
  it("nový hráč dostane token a verejné id", async () => {
    const r = await SELF.fetch("https://x/api/hello", {method: "POST", body: JSON.stringify({id: "v2workerdtestaaaaaaaaaaa1"}), headers: {"cf-connecting-ip": "1.2.3.4"}});
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.tok).toBeTruthy();
    expect(j.pid).toHaveLength(16);
  });
  it("admin bez kľúča je odmietnutý", async () => {
    const r = await SELF.fetch("https://x/api/stats", {method: "POST", body: "{}"});
    expect(r.status).toBe(401);
  });
  it("radar ďaleko od Slovenska vráti chybu, nie dáta", async () => {
    const r = await SELF.fetch("https://x/api/planes?lat=10&lon=10&r=40");
    expect(r.status).toBe(404);
  });
  it("/admin má prísnu bezpečnostnú politiku", async () => {
    const r = await SELF.fetch("https://x/admin");
    expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });
});
