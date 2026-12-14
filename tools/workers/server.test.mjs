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
  it("prepojenie tabletu cez QR: tablet čaká, mobil potvrdí, tablet len číta kartičky", async () => {
    const post = (path, body) => SELF.fetch("https://x" + path, {method: "POST", body: JSON.stringify(body), headers: {"cf-connecting-ip": "1.2.3.5"}});
    const hello = async id => ({id, tok: (await (await post("/api/hello", {id})).json()).tok});
    const phone = await hello("v2pairphoneaaaaaaaaaaaa1"), tab = await hello("v2pairtabletaaaaaaaaaaa1");
    const c = await (await post("/api/pair/req", tab)).json();
    expect(c.code).toMatch(/^\d{6}$/);
    expect((await (await post("/api/pair/poll", tab)).json()).state).toBe("wait");
    expect((await post("/api/pair/approve", {...tab, code: c.code})).status).toBe(400);
    expect((await post("/api/pair/approve", {...phone, code: "000000" === c.code ? "000001" : "000000"})).status).toBe(400);
    const a = await post("/api/pair/approve", {...phone, code: c.code, types: ["B738", "A320"], nick: "Pilot"});
    expect(a.status).toBe(200);
    const done = await (await post("/api/pair/poll", tab)).json();
    expect(done.state).toBe("ok");
    expect(done.types).toEqual(["B738", "A320"]);
    expect(done.nick).toBe("Pilot");
    expect((await (await post("/api/pair/poll", tab)).json()).state).toBe("expired");
    expect((await (await post("/api/pair/sync", {...phone, types: ["B738", "A320", "B77W"]})).json()).viewers).toBe(1);
    expect((await (await post("/api/pair/view", tab)).json()).types).toContain("B77W");
    expect((await post("/api/pair/view", {id: tab.id, tok: "zly"})).status).toBe(401);
    await post("/api/pair/off", phone);
    expect((await post("/api/pair/view", tab)).status).toBe(404);
  });
  it("/admin má prísnu bezpečnostnú politiku", async () => {
    const r = await SELF.fetch("https://x/admin");
    expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });
});
