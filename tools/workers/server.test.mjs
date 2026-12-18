// Server v skutočnom runtime Workers: Durable Object „Sky“ so SQLite, API a bezpečnostné hlavičky.
import {SELF, env, runInDurableObject} from "cloudflare:test";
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
  it("prepojenie tabletu cez QR: tablet bez účtu čaká, mobil potvrdí, tablet len číta kartičky", async () => {
    const post = (path, body) => SELF.fetch("https://x" + path, {method: "POST", body: JSON.stringify(body), headers: {"cf-connecting-ip": "1.2.3.5"}});
    const hello = async id => ({id, tok: (await (await post("/api/hello", {id})).json()).tok});
    const phone = await hello("v2pairphoneaaaaaaaaaaaa1"), tab = {key: "tabletkey_aaaaaaaaaaaaaaaaaaaaaaaaaaaa"};
    expect((await post("/api/pair/req", {key: "kratky"})).status).toBe(400);
    const c = await (await post("/api/pair/req", tab)).json();
    expect(c.code).toMatch(/^\d{6}$/);
    expect((await (await post("/api/pair/poll", tab)).json()).state).toBe("wait");
    expect((await post("/api/pair/approve", {code: c.code})).status).toBe(401);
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
    expect((await post("/api/pair/view", {key: "inykluc_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"})).status).toBe(404);
    await post("/api/pair/off", phone);
    expect((await post("/api/pair/view", tab)).status).toBe(404);
  });
  it("nová kartička nad tebou: upozorní len na typ, ktorý hráč nemá, najviac raz za 90 min", async () => {
    const stub = env.SKY.get(env.SKY.idFromName("slovensko"));
    await runInDurableObject(stub, async sky => {
      const day = new Date(Date.now() + 86400e3).toISOString().slice(0, 10), now = Date.parse(day + "T10:00:00Z");
      sky.sql.exec("INSERT OR REPLACE INTO subs(id, sub, lat, lon, k, moment, t, nt, have) VALUES('v2ntaaaaaaaaaaaaaaaaaaa1', '{}', 48.2, 17.4, 'BA', 0, ?, 1, '[\"B738\"]')", now);
      // B738 (má) letí priamo nad ním, B77W (nemá) o ~4 min; obe smerujú k hráčovi zo západu
      const ac = [{hex: "aaaaa1", t: "B738", lat: 48.2, lon: 17.38, gs: 450, track: 90, alt_baro: 10000},
        {hex: "aaaaa2", t: "B77W", lat: 48.2, lon: 16.9, gs: 450, track: 90, alt_baro: 11000}];
      sky._radarSnap = {t: now, f: Date.now(), provider: "test", m: new Map(ac.map(a => [a.hex, a]))};
      sky.setMeta("ntSlot", "");
      sky._noQuiet = true; // tichý čas (22–7) sa riadi skutočnými hodinami, test beží kedykoľvek
      await sky.newTypeAlert(now);
      const q = sky.sql.exec("SELECT title, body FROM queue WHERE id='v2ntaaaaaaaaaaaaaaaaaaa1'").toArray();
      expect(q.length).toBe(1);
      expect(q[0].title).toMatch(/^✨ Nová kartička nad tebou o \d+ min$/);
      expect(q[0].body).not.toContain("777");
      sky.setMeta("ntSlot", "");
      await sky.newTypeAlert(now + 1);
      expect(sky.sql.exec("SELECT COUNT(*) AS c FROM queue WHERE id='v2ntaaaaaaaaaaaaaaaaaaa1'").one().c).toBe(1);
    });
  });
  it("Môj let: mávnutia sa rátajú k letu, verejne len mestá, počty a emoji", async () => {
    const stub = env.SKY.get(env.SKY.idFromName("slovensko")), d = new Date().toISOString().slice(0, 10);
    await runInDurableObject(stub, async sky => {
      sky.fltWave(d, "WZZ2201", "4a8123", "A21N", "Poprad", "👋", Date.now());
      sky.fltWave(d, "WZZ2201", "4a8123", "A21N", "Poprad", "❤️", Date.now());
      sky.fltWave(d, "WZZ2201", "4a8123", "A21N", "", "👋", Date.now());
      sky.sql.exec("UPDATE flt SET iata='W62201' WHERE call='WZZ2201'");
      sky.sql.exec("INSERT INTO mails(day, hex, id, nick, town, k, msg, emoji, t, lc, txt) VALUES(?, '4a8123', 'v2mailaaaaaaaaaaaaaaaaa1', 'Tajné meno', 'Žilina', 'ZA', 0, '✉️', ?, 'tajne meno', 'Vitajte doma!')", d, Date.now());
    });
    const r = await SELF.fetch("https://x/api/flight?q=W6%202201");
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.n).toBe(3);
    expect(j.towns).toEqual([{t: "Poprad", n: 2, la: 49.059, lo: 20.297}]);
    expect(j.emoji["👋"]).toBe(2);
    expect(j.mails[0].m).toBe("Vitajte doma!");
    expect(JSON.stringify(j)).not.toContain("Tajné");
    expect(JSON.stringify(j)).not.toContain("v2mail");
    const l = await (await SELF.fetch("https://x/api/flights?q=WZZ")).json();
    expect(l.list[0].call).toBe("WZZ2201");
    expect((await SELF.fetch("https://x/api/flight?q=XXX999")).status).toBe(404);
  });
  it("/admin má prísnu bezpečnostnú politiku", async () => {
    const r = await SELF.fetch("https://x/admin");
    expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });
});
