# Čo to letí? – pokyny pre Claude

Slovenská PWA hra na pozorovanie lietadiel (radar, mávanie lietadlám, zbierka kartičiek, Denník, Hangár, Počúvaj oblohu).
Majiteľ nie je programátor a pracuje z iPhonu.

## Komunikácia
- Odpovedaj **po slovensky**, stručne a bez technického žargónu. Najprv výsledok, potom detaily.
- Keď majiteľ chce najprv audit alebo návrh („neupravujte kód, počkajte na schválenie“), kód nemeň, kým to neschváli.
- Väčšie audity a návrhy píš ako dokument (Claude Docs), nie do chatu.

## Bezpečnosť (nemenné pravidlá)
- **ADMIN_KEY nikdy nepýtaj, nevypisuj ani necommituj.** Majiteľ ho nesmie poslať nikomu, ani Claudovi. Admin panel (`/admin`) otvára sám.
- Necommituj žiadne tajomstvá (`.env`, kľúče, tokeny). Tajomstvá sú len v Cloudflare Secrets.
- Štatistiky a CSV export z admin panelu musia ostať anonymné: žiadne ID hráčov, prezývky, IP adresy ani polohy. Test to kontroluje.
- Nové zbieranie údajov o hráčoch → doplň `privacy.html`.

## Architektúra
- **Klient:** klasické skripty (nie moduly) so spoločným globálnym priestorom v `js/`. Poradie načítania je v `index.html`:
  core, ui, ar, space, weather, extras, account, social, atlas, wrapped, push, track, towns, catalog, cards, journal, mail, golden, teams, duel, sound, santa, brand, moment, skyreal, game, rocnik, sampion, kariera, ciel, zdielaj, spolu, avgeek, livemap, start, main.
  Pozor na kolízie globálnych mien (`tests/globals.test.mjs`).
- Rozširovanie cez `HOOKS` (live, heroStatic, caught, view, list, radar, fresh). Úložisko `LS`, stav `S`, zbierka `COL`.
- Nový kľúč v localStorage → pridaj ho do zoznamu v `tests/keys.test.mjs`.
- **Štýly:** `lib/tokens.css` (farby, vrstvy, pohyb, svetlý/tmavý režim), `lib/app.css`, `lib/journal.css`.
  `tests/css_budget.test.mjs` stráži počet hex farieb a `!important`, veľkosti písma zo škály a zaoblenia (8, nie 9 alebo 10). Nové farby patria do tokenov.
- **Service worker:** `sw.js`. Nový súbor appky pridaj do zoznamu `SHELL` aj do `APP_SCRIPTS` v `server/worker.js`.
- **Server:** Cloudflare Worker `server/worker.js` s Durable Objectom `Sky` (SQLite, `idFromName("slovensko")`), konfigurácia `wrangler.jsonc`.
  Server nasadzuje Cloudflare automaticky z `main`. Workflow „Nasadenie servera“ v GitHub Actions býva preskočený, to je v poriadku.
- **Radar (ADS-B):** server obnovuje snímku časovačom (alarm) každých 10 s, kým sa niekto za posledné 2 min pýtal na radar.
  Zdroje adsb.lol, airplanes.live a adsb.fi sa striedajú podľa rozpočtu. Klient má jeden plánovač (`radarSchedule`), dopočíta polohu 45/90 s a plynule prechádza medzi snímkami.
  Podrobnosti a stav realizácie: audit https://claude.ai/artifact/D7ZQSUHbzAfwH6m4kqubN9
- **Admin panel:** `/admin` (HTML vo funkcii `adminPage` v `server/worker.js`), dáta z `/api/stats` (`adminReport`, denný archív v tabuľke `daily`), export CSV.
  Admin JavaScript je v šablónovom reťazci: nepoužívaj v ňom spätné apostrofy, `${` ani spätné lomky.
- Prevádzkové postupy: `RUNBOOK.md`, bezpečnosť: `SECURITY.md`.
- **Stránky lietadiel** a články (`lietadla/`, `clanky/`, `cs/letadla/`, `cs/clanky/`, `sitemap.xml`) sa needitujú ručne: zdroj je `tools/aircraft-spot.json`, `tools/guides.mjs` a katalóg, generuje ich `node tools/aircraft-pages.mjs`.
- **Vývojárske nástroje:** `tools/` (vlastný package.json, mimo appky aj servera, v `.assetsignore`), testy servera vo workerd v `tools/workers/`. Workflowy Kvalita, Web, CodeQL, Scorecard, OWASP ZAP, sitespeed.io, k6 a Zmenšenie obrázkov zatiaľ len hlásia (prehľad v RUNBOOK, sekcia Kontroly kvality).

## Testy
- Node testy: `for f in tests/*.test.mjs; do node $f || echo "FAIL $f"; done`. Kontrola syntaxe: `node --check` na `js/*.js`, `sw.js` a `server/worker.js`.
- Nový test `tests/*.test.mjs` pridaj aj do `.github/workflows/test.yml`.
- `tests/smoke.py` je Playwright test celej appky (Chromium + WebKit). Spúšťa sa v CI, lokálne zvyčajne nie.
- Známe chyby v CI:
  - Job **appka-webkit** padá na starých veciach, ktoré nesúvisia so zmenami: `smoke.py` riadok 143 (`arFlip` v `home_regressions`) a riadky 496/497 (GPS fixture).
  - Test prenosu bodov (okolo riadku 417 v `smoke.py`) je občas nestabilný. Stačí znova spustiť neúspešné joby (`gh api -X POST repos/Slovakiana/cotoleti-app/actions/runs/<id>/rerun-failed-jobs`).

## Vydanie novej verzie
1. Spusti všetky testy.
2. `node tests/bump.mjs` (zvýši verziu v `index.html` a v `sw.js`), potom `node tests/version.test.mjs`.
3. Commit so slovenskou správou v tvare `vNNN: čo sa zmenilo` a s odrážkami.
4. Push do `main`. GitHub Pages nasadí appku, Cloudflare server. Majiteľ doteraz chcel zmeny priamo v `main`; ak prostredie vyžaduje vetvu, vytvor PR a povedz mu to.
5. Over CI: `gh api "repos/Slovakiana/cotoleti-app/actions/runs?head_sha=$(git rev-parse HEAD)"`. Joby `test` a `appka` musia byť zelené.
6. Majiteľovi napíš krátko po slovensky, čo sa zmenilo a čo má vedieť.
