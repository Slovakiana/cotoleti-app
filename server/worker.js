// Cloudflare Worker pre appku „Čo to letí?“
//  /?url=…        → sprostredkuje dáta len z povolených zdrojov (s CORS hlavičkou)
//  /api/sky       → živé počty: kto pozerá hore, mávanie, kraje, rekord, spoločný moment, kamoši
//  /api/wave      → zamávaj lietadlu
//  /api/vapid     → verejný kľúč pre upozornenia
//  /api/sub       → prihlásenie na upozornenia
//  /api/track     → sledovanie letu (upozornenie, keď bude nad tebou)
//  /api/msg       → text posledného upozornenia (číta ho service worker)
//  /api/moment    → „bol som pri spoločnom momente“
//  cron každú minútu → spoločný moment + blížiace sa sledované lety
import { DurableObject } from "cloudflare:workers";

const ALLOW = ["api.adsbdb.com","celestrak.org","api.open-meteo.com"];
const API_BODY_BYTES = 4096;
const TRANSFER_DATA_BYTES = 1_500_000;
const TRANSFER_BODY_BYTES = 2 * TRANSFER_DATA_BYTES + 4096;
const ACCOUNT_CODE_MS = 10 * 60e3;
const ACCOUNT_BACKUP_KEYS = new Set([
  "ctl_col", "ctl_collectorHunt", "ctl_daily", "ctl_season", "ctl_waved", "ctl_waveN",
  "ctl_nick", "ctl_seen", "ctl_log", "ctl_famScore", "ctl_kdDone", "ctl_kdDay",
  "ctl_gstreak", "ctl_gday", "ctl_streakp", "ctl_adopt", "ctl_momJoined", "ctl_momPts",
  "ctl_goldWon", "ctl_mayor", "ctl_wanted", "ctl_wantedK", "ctl_inv", "ctl_invSeen",
  "ctl_wpd", "ctl_mpd", "ctl_rival", "ctl_hidSeen", "ctl_guessed", "ctl_moment", "ctl_legp"
]);
function accountBackup(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (!value.ctl_col || typeof value.ctl_col !== "object" || Array.isArray(value.ctl_col)) return null;
  const data = JSON.stringify(Object.fromEntries(Object.entries(value).filter(([key]) => ACCOUNT_BACKUP_KEYS.has(key))));
  return TEXT_ENCODER.encode(data).byteLength <= TRANSFER_DATA_BYTES ? data : null;
}
const TEXT_ENCODER = new TextEncoder();
const boundedBody = async (req, limit) => {
  if (Number(req.headers.get("content-length") || 0) > limit) return null;
  if (!req.body) return "";
  const reader = req.body.getReader(), decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const {done, value} = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > limit) { reader.cancel().catch(() => {}); return null; }
    text += decoder.decode(value, {stream: true});
  }
};
function objectJSON(text) {
  try { const value = JSON.parse(text); return value && typeof value === "object" && !Array.isArray(value) ? value : null; }
  catch (e) { return null; }
}
const EMO = ["👋","❤️","🇸🇰","🔥","😂","🫡"];
// Typy s vlastnou kartičkou v Atlase (js/catalog.js) – pre štatistiku „Lietadlá bez kartičky“. Test drží zoznamy v zhode.
const ATLAS_TYPES = new Set("A318 A319 A320 A20N A321 A21N BCS1 BCS3 B737 B738 B739 B38M B39M B752 E75L E190 E195 E290 E295 CRJ7 CRJ9 AT43 AT75 AT76 DH8D A332 A333 A339 A343 A346 A359 A35K A388 B744 B748 B763 B764 B772 B77L B77W B788 B789 B78X MD11 BLCF A3ST A337 A124 IL76 A400 C130 C30J C17 K35R E3TF L39 F16 EUFI GRIF F35 GLF6 GA6C GLEX GL7T CL35 C68A FA7X LJ45 PC12 PC24 C172 C152 P28A DA40 SR22 EC35 EC45 A109 A139 B06 R44 H60 MI8 B429 L410 C27J AN2 AN12 E55P C56X BE20 TBM9 C208 GLF5 A306 B734 B735 CRJ2 AT72 SF34 A338 B762 CL60 F2TH C25A C510 GL5T GA7C C680 E50P B350 F900 E390 C295 L159 MI24 UH1Y H47 R135 Q4 W3 EC25 F100 A189 M28 A169 PC7 Z37 Z37T Z26 Z42 Z43 BL13 L13S SD4 WT9 SHRK DA42 DV20 PA34 P06T PZ04 AS50 R22 R66 C140 D328 M600 B3XM B779 AN30 DC6 C25B LJ60 C5M".split(" "));
const KRAJE = ["BA","TT","TN","NR","ZA","BB","PO","KE","PH","SC","JC","PL","KV","UL","LB","HK","PA","VY","JM","OL","ZL","MS","XX"];
const CORS = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type, x-admin-key","Access-Control-Expose-Headers":"Retry-After, X-Next-Snapshot, X-Snapshot-Age, X-Live-Age","Access-Control-Max-Age":"86400"};
// siete dátových centier a VPN – mávnutia z nich sa do súťaží nerátajú (AWS, Google, Azure, DigitalOcean, OVH, Hetzner, M247, Datacamp, Linode, Vultr, Contabo, Oracle, Alibaba, Scaleway, Leaseweb)
const BIG_TOWNS = ["Bratislava", "Košice", "Prešov", "Žilina", "Banská Bystrica", "Nitra", "Trnava", "Trenčín", "Martin", "Poprad"];
const DC_ASN = new Set([16509, 14618, 15169, 396982, 8075, 14061, 16276, 24940, 9009, 60068, 63949, 20473, 51167, 31898, 45102, 12876, 60781, 212238, 136787]);
const UA = "cotoleti-app/1.0 (+https://github.com/Slovakiana/cotoleti-app)";
/* 🃏 vzácnosť typov (zhodná s js/core.js) – server z nej počíta zbierkové skóre a šancu na shiny */
const T_L = new Set(["B778","B3XM","B742","DC10","B779","AN30","DC6","A124","A225","BLCF","A3ST","A337","C5M","B52","U2","AN22","B2","VC25","F35","MD11","A346","IL76"]);
const T_E = new Set(["A400","C17","K35R","E3TF","E3CF","AN12","L39","F16","GRIF","EUFI","F18","F15","C130","C30J","C27J","RQ4","Q4","P8","R135","C295","CN35","C390","E390","L159","MI24","UH1Y","H47"]);
const T_R = new Set(["A388","B744","B748","A343","GL7T","GLF5","AN26","L410","AN2","DC3","JU52","Z37","Z37T","Z26","PZ04","H60","MI8","B735","CRJ2","SF34","A338","B762","F100","A189","W3","EC25","M28"]);
const T_U = /^(F2TH|B734|AT72|Z42|SHRK|PC7|F900|B73[23]|AS3|AS6|H160|B412|B212|B505|A119|R66|NH90|S76|A30B|A306|A310|A33|A35|B76|B77|B78|B75|AT4|AT7|DH8|EC|AS5|A109|A139|A169|B06|B407|B429|R44|R22|S92|GLF|GL|CL|FA|F9|C68|C700|PC24|LJ|E55|E50|E35|E545|E550|H25|PRM1|BE40|C650|C750|HDJT|SF50|C56|C55|C25|C510|BE20|B350|TBM|P180|C208|PC12|GA[5-8]C)/;
const TYPES_SRV = {C140: "Cessna 140", D328: "Dornier 328", M600: "Piper M500/M600", B779: "Boeing 777-9", AN30: "Antonov An-30", DC6: "Douglas DC-6", E390: "Embraer C-390", C295: "Airbus C295", L159: "Aero L-159", MI24: "Mi-24", UH1Y: "UH-1Y Venom", H47: "CH-47 Chinook", R135: "RC-135", Q4: "Global Hawk", RQ4: "Global Hawk", P8: "P-8 Poseidon", Z37: "Čmelák", A124: "Antonov An-124", BLCF: "Boeing Dreamlifter", A3ST: "Airbus Beluga", A337: "Airbus BelugaXL", C5M: "C-5 Galaxy", B52: "B-52", F35: "F-35", MD11: "MD-11", A346: "Airbus A340-600", IL76: "Iljušin Il-76", A400: "Airbus A400M", C17: "C-17 Globemaster", K35R: "KC-135 tanker", E3TF: "AWACS", F16: "F-16", GRIF: "Gripen", EUFI: "Eurofighter", C130: "C-130 Hercules", C30J: "C-130J", C27J: "C-27J Spartan", H60: "Black Hawk", MI8: "Mi-17", L39: "L-39", VC25: "Air Force One", U2: "U-2", B2: "B-2"};
const T_ALIAS = {AS32: "EC25", C25C: "C25B", B733: "B734", AT44: "AT43", AT45: "AT43", AT46: "AT43", E75S: "E75L", CRJX: "CRJ9", MI17: "MI8", MI171: "MI8", UH60: "H60", S70: "H60", C390: "E390", RQ4: "Q4", S22T: "SR22", P28R: "P28A", P28T: "P28A", P28B: "P28A", C150: "C152", CL30: "CL35", L13: "BL13", BLAN: "BL13", P46T: "M600"};
Object.assign(TYPES_SRV, {Z43: "Zlín Z-43", BL13: "Let L-13 Blaník", L13S: "Aerotechnik L-13 Vivat"});
const tAlias = t => T_ALIAS[t] || t;
const WAVE_DAY_LIMIT = 400;
// v234: do ligy sa za deň ráta najviac 100 overených mávnutí na hráča (predtým 25)
const LEAGUE_DAY_LIMIT = 100;
// v238: prvý Ročník (pečiatky typov za kalendárny rok)
const YEAR_FROM = 2027;
const CHAMP_MIN = 3; // koruna typu až od troch overených stretnutí
function normalizeType(value) {
  const type = String(value || "").trim().toUpperCase();
  return /^[A-Z0-9]{2,5}$/.test(type) && !["UNK", "UNKN", "ZZZZ", "NONE", "NA", "NIL", "GLID"].includes(type) ? tAlias(type) : "";
}
const tierOf = t0 => { const t = tAlias(t0); return !t ? "c" : T_L.has(t) ? "l" : T_E.has(t) ? "e" : T_R.has(t) ? "r" : T_U.test(t) ? "u" : "c"; };
const TIER_W = {c: 3, u: 8, r: 25, e: 45, l: 80};
const SHINY_P = {c: 15, u: 30, r: 60, e: 80, l: 100}; // z 1000
/* 📅 edície „Bol som pri tom“ – časové okná (UTC), číslované serverom */
const EVENTS = [
  {id: "advent2026", n: "Prvá adventná nedeľa 2026", from: "2026-11-28T23:00:00Z", to: "2026-11-29T23:00:00Z"},
  {id: "mikulas2026", n: "Mikulášske lietadlo 2026", from: "2026-12-05T23:00:00Z", to: "2026-12-06T23:00:00Z"},
  {id: "lucia2026", n: "Lucia 2026", from: "2026-12-12T23:00:00Z", to: "2026-12-13T23:00:00Z"},
  {id: "zslnovrat2026", n: "Zimný slnovrat 2026", from: "2026-12-20T23:00:00Z", to: "2026-12-21T23:00:00Z"},
  {id: "vianoce2026", n: "Štedrý deň 2026", from: "2026-12-23T23:00:00Z", to: "2026-12-24T23:00:00Z"},
  {id: "silvester2026", n: "Posledné lietadlo 2026", from: "2026-12-31T19:00:00Z", to: "2026-12-31T23:00:00Z"},
  {id: "novyrok2027", n: "Prvé lietadlo 2027", from: "2026-12-31T23:00:00Z", to: "2027-01-01T23:00:00Z"},
  {id: "valentin2027", n: "Valentínske lietadlo 2027", from: "2027-02-13T23:00:00Z", to: "2027-02-14T23:00:00Z"},
  {id: "rovnodennost2027", n: "Jarná rovnodennosť 2027", from: "2027-03-19T23:00:00Z", to: "2027-03-20T23:00:00Z"},
  {id: "stefanik2027", n: "Deň Štefánika 2027", from: "2027-05-03T22:00:00Z", to: "2027-05-04T22:00:00Z"},
  {id: "detom2027", n: "Deň detí 2027", from: "2027-05-31T22:00:00Z", to: "2027-06-01T22:00:00Z"},
  {id: "slnovrat2027", n: "Letný slnovrat 2027", from: "2027-06-20T22:00:00Z", to: "2027-06-21T22:00:00Z"},
  {id: "zatmenie2027", n: "Zatmenie Slnka 2027", from: "2027-08-02T08:10:00Z", to: "2027-08-02T10:30:00Z"},
  {id: "perzeidy2027", n: "Noc Perzeíd 2027", from: "2027-08-12T20:00:00Z", to: "2027-08-13T02:00:00Z"},
  {id: "snp2027", n: "Výročie SNP 2027", from: "2027-08-28T22:00:00Z", to: "2027-08-29T22:00:00Z"},
  {id: "halloween2027", n: "Strašidelné lietadlo 2027", from: "2027-10-31T16:00:00Z", to: "2027-10-31T23:00:00Z"},
];
// Každá edícia má jeden kľúč bez ohľadu na počet jej polootvorených okien.
// Pri prípadnom prekrývaní rôznych edícií zachovávame poradie v EVENTS.
function eventEditionAt(time, events = EVENTS) {
  return events.find(event => (event.windows || [[event.from, event.to]]).some(([from, to]) =>
    time >= Date.parse(from) && time < Date.parse(to))) || null;
}
// 🇨🇿 upozornenia pre hráčov s appkou po česky (jazyk si server pamätá pri odbere)
const PUSH_CS = [
  ["Tvoja koruna má nového majiteľa", "Tvoje koruna má nového majitele"], [" stretnutí. Získaj ju späť!", " setkání. Získej ji zpět!"],
  ["Si Starosta oblohy!", "Jsi Starosta oblohy!"], [" – najaktívnejší spotter mesiaca (", " – nejaktivnější spotter měsíce ("],
  ["Spolu ste to dali – každý dostáva +25 bodov navyše!", "Společně jste to dali – každý dostává +25 bodů navíc!"],
  ["Zlaté lietadlo odletelo. Tvoja zlatá kartička ostáva ✨", "Zlaté letadlo odletělo. Tvoje zlatá kartička zůstává ✨"],
  ["Pozri hore. Teraz.", "Podívej se nahoru. Teď."], ["Celé Slovensko sa práve pozerá na oblohu.", "Všichni se právě dívají na oblohu."],
  ["Nad Slovenskom letí ", "Nad Slovenskem letí "], ["Máš 3 minúty.", "Máš 3 minuty."],
  ["Legendárne lietadlo pri tebe!", "Legendární letadlo u tebe!"], ["Epické lietadlo pri tebe!", "Epické letadlo u tebe!"],
  [" km od teba. Pozri hore a zamávaj!", " km od tebe. Podívej se nahoru a zamávej!"],
  ["Letí sem typ, ktorý ešte nemáš.", "Letí sem typ, který ještě nemáš."], ["A je to vzácna kartička", "A je to vzácná kartička"], ["A je to legendárna kartička", "A je to legendární kartička"],
  ["Tvoj lov: ", "Tvůj lov: "], ["Lietadlo z tvojho loveckého zoznamu letí k tebe. Vyjdi von a zamávaj", "Letadlo z tvého loveckého seznamu letí k tobě. Vyjdi ven a zamávej"],
  ["Santa práve vzlietol!", "Santa právě vzlétl!"], ["Do 22:00 preletí aj nad vašou strechou. Zavolaj deti k oknu.", "Do 22:00 přeletí i nad vaší střechou. Zavolej děti k oknu."],
  ["O 5 minút mávame všetci", "Za 5 minut máváme všichni"], ["Nedeľná vlna o 18:00. Pomôž svojmu kraju vyhrať.", "Nedělní vlna v 18:00. Pomoz svému kraji vyhrát."],
  ["Dnes edícia ", "Dnes edice "], ["Zamávaj lietadlu a môžeš získať číslovanú kartičku.", "Zamávej letadlu a můžeš získat číslovanou kartičku."],
  ["Včera na oblohe", "Včera na obloze"], ["Týždeň sa skončil", "Týden skončil"], ["Tvoje miesto v lige: ", "Tvoje místo v lize: "], ["Pozri si víťazov a súpera na tento týždeň.", "Podívej se na vítěze a soupeře na tento týden."],
  ["Tvoje miesto: ", "Tvoje místo: "], ["Pozri si, kto vyhral.", "Podívej se, kdo vyhrál."], ["Víťaz dňa: ", "Vítěz dne: "], ["Dnes môžeš vyhrať ty.", "Dnes můžeš vyhrát ty."], ["Predbehli ťa v lige", "Předběhli tě v lize"],
  ["O 15:00 vzlieta Santa", "V 15:00 vzlétá Santa"], ["Platí len do polnoci.", "Platí jen do půlnoci."], ["Platí len dnes.", "Platí jen dnes."],
  ["Prvá adventná nedeľa", "První adventní neděle"], ["Mikulášske lietadlo", "Mikulášské letadlo"], ["Zimný slnovrat", "Zimní slunovrat"], ["Štedrý deň", "Štědrý den"],
  ["Posledné lietadlo", "Poslední letadlo"], ["Prvé lietadlo", "První letadlo"], ["Valentínske lietadlo", "Valentýnské letadlo"], ["Jarná rovnodennosť", "Jarní rovnodennost"],
  ["Deň Štefánika", "Den Štefánika"], ["Deň detí", "Den dětí"], ["Letný slnovrat", "Letní slunovrat"], ["Zatmenie Slnka", "Zatmění Slunce"], ["Noc Perzeíd", "Noc Perseid"],
  ["Výročie SNP", "Výročí SNP"], ["Strašidelné lietadlo", "Strašidelné letadlo"],
  ["O 5 dní letí Santa", "Za 5 dní letí Santa"], ["Pozri, kedy preletí nad tvojím mestom, a pošli to rodine.", "Podívej se, kdy přeletí nad tvým městem, a pošli to rodině."],
  [" dní v rade", " dní v řadě"], ["Dnes ešte chýba jedno 👋 – pozri hore, lietadlá letia.", "Dnes ještě chybí jedno 👋 – podívej se nahoru, letadla létají."],
  ["Do konca mesiaca 3 dni", "Do konce měsíce 3 dny"], [" ťa v meste ", " tě ve městě "], [" vedie o ", " vede o "],
  [" ťa predbehol(a)", " tě předběhl(a)"], ["V lige kamarátov ti chýba ", "V lize kamarádů ti chybí "], ["Kamarát", "Kamarád"],
  ["práve teraz", "právě teď"], ["Vybehni von a zamávaj. Ťukni a ukážeme ti, kam sa pozrieť.", "Vyběhni ven a zamávej. Ťukni a ukážeme ti, kam se podívat."],
  [" ťa porazil(a) ", " tě porazil(a) "], [" prehral(a) s tebou ", " prohrál(a) s tebou "], ["Súboj kartičiek – daj si odvetu!", "Souboj kartiček – dej si odvetu!"],
  ["O minútu nad tebou", "Za minutu nad tebou"], [" priletí", " přiletí"], [" zo smeru ", " ze směru "],
  ["Zamknutá kartička sa otvorila", "Zamčená kartička se otevřela"],
  ["Otvor appku a pozri, aké vzácne lietadlo ti pribudlo. Keď mu zamávaš, kartička bude celá tvoja.", "Otevři appku a podívej se, jaké vzácné letadlo ti přibylo. Až mu zamáváš, kartička bude celá tvoje."],
  ["Dnes okolo ", "Dnes kolem "], ["Čoskoro", "Brzy"], ["Včera tu letel ", "Včera tu letěl "], [" a jeho kartičku ešte nemáš.", " a jeho kartičku ještě nemáš."],
  ["Pohľadnica z mesta ", "Pohlednice z města "], ["Pohľadnice z ", "Pohlednice z "], [" miest", " míst"],
  ["Lietadlá, ktorým si zamával(a), pristáli v mestách: ", "Letadla, kterým jsi zamával(a), přistála ve městech: "], [" a ďalších ", " a dalších "],
  ["Pozri si pohľadnice v appke.", "Podívej se na pohlednice v appce."], [", ktorému si zamával(a), práve pristálo.", ", kterému jsi zamával(a), právě přistálo."],
  ["Pozri si pohľadnicu v appke.", "Podívej se na pohlednici v appce."], ["cieľa", "cíle"],
  ["Čínska stanica Tiangong", "Čínská stanice Tiangong"], [" minút nad tebou", " minut nad tebou"], [", vystúpi až ", ", vystoupá až "],
  ["Jasná „hviezda“, ktorá nebliká.", "Jasná „hvězda“, která nebliká."],
  ["Nad tebou sa niečo deje", "Nad tebou se něco děje"], ["Ťukni a pozri, čo to letí.", "Ťukni a podívej se, co to letí."],
  ["Tvoj týždeň na oblohe", "Tvůj týden na obloze"], ["Tento týždeň: ", "Tento týden: "], [" nové kartičky", " nové kartičky"], [" nových kartičiek", " nových kartiček"], [" nová kartička", " nová kartička"],
  ["Máš rekord týždňa!", "Máš rekord týdne!"], ["Súboj krajín: vedie Slovensko", "Souboj zemí: vede Slovensko"], ["Súboj krajín: vedie Česko", "Souboj zemí: vede Česko"],
  ["Súboj krajín: zatiaľ remíza", "Souboj zemí: zatím remíza"],
  ["Pozri hore a zamávaj!", "Podívej se nahoru a zamávej!"], ["Otvor radar a zamávaj!", "Otevři radar a zamávej!"], ["Pozri na ", "Podívej se na "],
  ["vzácne lietadlo", "vzácné letadlo"], ["Lietadlo", "Letadlo"], ["človek", "člověk"], ["ľudia", "lidé"], ["ľudí", "lidí"],
  ["severovýchod", "severovýchod"], ["juhovýchod", "jihovýchod"], ["juhozápad", "jihozápad"], ["juh", "jih"],
];
function pushCs(s) {
  let out = String(s || "").replace(/ o (~?\d+) min/g, " za $1 min");
  for (const [sk, cs] of PUSH_CS) if (out.includes(sk)) out = out.split(sk).join(cs);
  return out;
}
// SNAPSHOT_AGE: čerstvosť polohy na overenie mávnutia. Radar pre klienta je živý do 45 s,
// jednotlivé lietadlo do 90 s (klient ho dopočítava sám), ako posledná známa obloha do 2 min.
const SNAPSHOT_AGE = 30e3, RADAR_PREVIEW_AGE = 120e3, RADAR_LIVE_AGE = 45e3, RADAR_PLANE_AGE = 90e3;
// Snímka sa obnovuje časovačom (alarm) každých 10 s, kým sa niekto za posledné 2 min pýtal na radar.
const RADAR_ACTIVE_INTERVAL = 10e3, RADAR_SAVING_INTERVAL = 30e3, RADAR_STRETCH_INTERVAL = 90e3, RADAR_IDLE = 120e3;
// v221: stred posunutý, aby 250 NM pokrylo Slovensko aj celé Česko
const RADAR_REGION = "point/49.3/17.8/250";
const RADAR_DAY = 86400e3, RADAR_HOUR = 3600e3;
const ADSB_NAMES = ["adsb.lol", "airplanes.live", "adsb.fi", "adsb.lol verejný"];
const positionTime = (a, at) => at - Math.max(0, Number(a.seen_pos) || 0) * 1000;
const retryDelay = (value, now) => {
  if (!value) return 60e3;
  const seconds = Number(value);
  const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now;
  return Number.isFinite(delay) ? Math.max(15e3, delay) : 60e3;
};
const ADSB_ORIGINS = ["https://api.adsb.lol/v2/", "https://api.airplanes.live/v2/", "https://opendata.adsb.fi/api/v2/", "https://api.adsb.lol/v2/"];
const radarCoordinates = (lat, lon, radius) => {
  if (lat == null || lon == null || lat === "" || lon === "") return null;
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180 || distKm(la, lo, 49.3, 17.8) > 470) return null;
  // do 100 NM: appka zobrazuje aj lietadlá za obzorom (mimo zvoleného okruhu)
  return {la, lo, r: Math.min(100, Math.max(5, num(radius) || 40))};
};
const currentAircraft = a => a && /^~?[a-f0-9]{6}$/i.test(a.hex || "") &&
  Number.isFinite(a.lat) && Math.abs(a.lat) <= 90 && Number.isFinite(a.lon) && Math.abs(a.lon) <= 180 &&
  !(a.seen_pos >= 60);
const privateAircraft = a => a.dbFlags & 12 ? {hex: a.hex, t: a.t || "", r: "", ownOp: "", flight: "", desc: "", dbFlags: a.dbFlags, lat: a.lat, lon: a.lon,
  alt_baro: a.alt_baro, alt_geom: a.alt_geom, gs: a.gs, track: a.track, baro_rate: a.baro_rate,
  geom_rate: a.geom_rate, track_rate: a.track_rate, category: a.category, emergency: a.emergency, seen_pos: a.seen_pos} : a;
async function liveFeed(url, timeout, token) {
  const deadline = AbortSignal.timeout(timeout);
  const headers = {"User-Agent": UA};
  if (token) headers["x-api-key"] = token;
  // Použi rovnakú cestu cez cache Cloudflare ako fungujúci anonymný radar.
  // Autentifikované odpovede ostávajú mimo zdieľanej cache.
  const transport = token ? {cache: "no-store"} : {cf: {cacheTtl: 5, cacheEverything: true}};
  const response = await fetch(url, {headers, ...transport, redirect: "manual", signal: deadline});
  if (!response.ok) {
    const error = Object.assign(Error("upstream " + response.status), {status: response.status, retry: response.headers.get("Retry-After")});
    if (response.body) response.body.cancel().catch(() => {});
    throw error;
  }
  const payload = await response.text(), data = JSON.parse(payload), ac = data?.ac || data?.aircraft;
  const bytes = token ? Math.max(Number(response.headers.get("Content-Length")) || 0, new TextEncoder().encode(payload).length) : 0;
  if (!Array.isArray(ac)) throw Error("upstream format");
  const t = Number(data.now || 0), at = t > 0 ? (t < 1e12 ? t * 1000 : t) : NaN;
  if (!Number.isFinite(at) || Date.now() - at > SNAPSHOT_AGE || at - Date.now() > SNAPSHOT_AGE) throw Error("upstream stale");
  return {ac: ac.filter(currentAircraft), at: Math.min(Date.now(), at), bytes};
}
function elevDeg(km, altFt) { if (altFt == null || km == null) return null; const h = altFt * 0.3048, d = Math.max(km * 1000, 1); return Math.atan2(h - d * d / (2 * 6371e3), d) * 180 / Math.PI; }
const APP_SCRIPTS = new Set(["i18n", "deti", "core", "ui", "ar", "space", "weather", "extras", "account", "social", "atlas", "wrapped", "push", "track", "towns", "catalog", "cards", "journal", "mail", "let", "air", "landing", "golden", "teams", "duel", "sound", "santa", "brand", "moment", "skyreal", "game", "rocnik", "sampion", "kariera", "ciel", "zdielaj", "spolu", "vysledky", "livemap", "start", "avgeek", "main"]);
const RADAR_VIEW_CODES = ["location", "gps", "city", "ready", "quiet", "stale", "unavailable"];
const RADAR_RESULT_CODES = ["verified", "pending", "low", "gps", "stale", "other"];
const RADAR_USE_STEPS = [...RADAR_VIEW_CODES.map(k => "radar_first_" + k), "radar_opportunity", "radar_attempt", "radar_attempt_after_opportunity", ...RADAR_RESULT_CODES.map(k => "radar_result_" + k)];
const JOURNAL_USE_STEPS = ["journal_first_empty", "journal_first_filled", "journal_history_seen", "journal_list_entry", "journal_pass_seen", "journal_pass_open", "journal_preview_ready", "journal_map_failed"];
const HANGAR_USE_STEPS = ["hangar_first_empty", "hangar_first_owned", "hangar_album_seen", "hangar_album_detail", "hangar_feature_seen", "hangar_feature_detail", "hangar_vault_entry_seen", "hangar_vault_open", "hangar_vault_cards_seen", "hangar_vault_detail", "hangar_reveal_offer", "hangar_reveal_art", "hangar_pin_seen", "hangar_pin_saved"];
const COLLECTOR_USE_STEPS = ["collector_obtained", "collector_revealed", "collector_delayed_open", "collector_hunt_seen", "collector_hunt_chosen", "collector_form_seen", "collector_form_completed"];
const USE_STEPS = new Set(["active", "v_now", "v_journal", "v_col", "league", "national_atlas", "competition_seen", "league_open", "year_open", "league_loaded", "atlas_open", "atlas_loaded", "radar_ready", "radar_eligible", "ar", "sound", "record", "wave", "share", "card", "track", "gift", "wrapped", "pass", "entry", "tripshare", "ask_seen", "ask_share", "recap_seen", "recap_wave", "recap_share", "recap_off", "recap_push", "week_seen", "rival_ok", "rank_day", "rank_types", "rank_fame", ...JOURNAL_USE_STEPS, ...RADAR_USE_STEPS, ...HANGAR_USE_STEPS, ...COLLECTOR_USE_STEPS].map(k => "u:" + k));
const EV_STEPS = new Set(["open", "onboard", "gps_ok", "gps_deny", "manual", "wave1", "catch1", "catch5", "day2", "day7", "install", "push_ok", "share", "ref_join", "verified", "demo", "tt_open", "tt_wave", "ttcz_open", "ttcz_wave", "z_open", "z_wave"]);
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), {status: s, headers: {...CORS, "Content-Type": "application/json", "Cache-Control": "no-store", ...h}});
const cleanHex = h => String(h || "").toLowerCase().replace(/[^0-9a-f~]/g, "").slice(0, 8);
const cleanCs = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
const cleanId = i => String(i || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
const num = (v, d = null) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const b64u = buf => { const b = buf instanceof ArrayBuffer ? new Uint8Array(buf) : (typeof buf === "string" ? new TextEncoder().encode(buf) : buf); let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const MOMENT_MS = 3 * 60e3;
const PUSH_HOSTS = ["fcm.googleapis.com","updates.push.services.mozilla.com","push.services.mozilla.com","web.push.apple.com","notify.windows.com"];
const APP_ORIGINS = ["https://cotoleti.app","https://slovakiana.github.io","https://cotoleti-app.radovan-kudela.workers.dev","http://localhost:8765"];
// kraj a mesto počíta server sám – klientovi neveríme
const KRAJ_C = {BA:[48.15,17.11],TT:[48.38,17.59],TN:[48.89,18.04],NR:[48.31,18.08],ZA:[49.22,18.74],BB:[48.74,19.15],PO:[49.0,21.24],KE:[48.72,21.26]};
const TOWNS = [["Bratislava",48.148,17.107],["Košice",48.716,21.261],["Prešov",48.998,21.234],["Žilina",49.223,18.739],["Banská Bystrica",48.736,19.146],["Nitra",48.306,18.076],["Trnava",48.377,17.587],["Trenčín",48.894,18.044],["Martin",49.063,18.922],["Poprad",49.059,20.297],["Prievidza",48.774,18.627],["Zvolen",48.574,19.124],["Považská Bystrica",49.121,18.448],["Michalovce",48.755,21.918],["Nové Zámky",47.986,18.162],["Spišská Nová Ves",48.944,20.565],["Komárno",47.763,18.129],["Levice",48.217,18.604],["Humenné",48.937,21.906],["Bardejov",49.292,21.276],["Liptovský Mikuláš",49.083,19.612],["Lučenec",48.330,19.667],["Piešťany",48.592,17.827],["Ružomberok",49.075,19.302],["Topoľčany",48.561,18.175],["Trebišov",48.629,21.720],["Čadca",49.438,18.789],["Dubnica nad Váhom",48.959,18.172],["Rimavská Sobota",48.383,20.022],["Partizánske",48.628,18.375],["Šaľa",48.152,17.874],["Vranov nad Topľou",48.889,21.684],["Pezinok",48.289,17.267],["Hlohovec",48.426,17.803],["Brezno",48.806,19.638],["Senica",48.680,17.367],["Nové Mesto nad Váhom",48.757,17.831],["Dunajská Streda",47.993,17.619],["Snina",48.988,22.152],["Senec",48.220,17.400],["Žiar nad Hronom",48.592,18.853],["Rožňava",48.660,20.532],["Dolný Kubín",49.209,19.296],["Bánovce nad Bebravou",48.719,18.258],["Púchov",49.124,18.326],["Malacky",48.436,17.018],["Handlová",48.728,18.762],["Kežmarok",49.135,20.429],["Stará Ľubovňa",49.300,20.687],["Sereď",48.287,17.735],["Kysucké Nové Mesto",49.300,18.786],["Galanta",48.190,17.727],["Levoča",49.025,20.588],["Detva",48.557,19.420],["Skalica",48.845,17.226],["Revúca",48.683,20.117],["Myjava",48.756,17.568],["Svidník",49.306,21.568],["Stupava",48.274,17.032],["Šurany",48.086,18.186],["Štúrovo",47.799,18.718],["Veľký Krtíš",48.211,19.338],["Sabinov",49.102,21.098],["Krupina",48.355,19.065],["Námestovo",49.408,19.480],["Tvrdošín",49.337,19.556],["Stropkov",49.202,21.651],["Gelnica",48.855,20.937],["Moldava nad Bodvou",48.614,21.000],["Medzilaborce",49.272,21.903],["Banská Štiavnica",48.449,18.910],["Turčianske Teplice",48.862,18.862],["Bytča",49.224,18.559],["Žarnovica",48.484,18.721],["Poltár",48.431,19.794],["Sobrance",48.745,22.181],["Kráľovský Chlmec",48.423,21.980],["Šamorín",48.031,17.309],["Modra",48.333,17.307]];
// 🇨🇿 Česko (v221): mestá s krajom a zjednodušený obrys krajiny
const CZ_TOWNS = [["Praha",50.088,14.42,"PH",0],["Brno",49.195,16.608,"JM",1],["Ostrava",49.835,18.282,"MS",2],["Plzeň",49.747,13.378,"PL",3],["Liberec",50.767,15.056,"LB",4],["Olomouc",49.594,17.251,"OL",5],["České Budějovice",48.975,14.474,"JC",6],["Hradec Králové",50.209,15.833,"HK",7],["Pardubice",50.038,15.779,"PA",8],["Ústí nad Labem",50.661,14.032,"UL",9],["Zlín",49.226,17.667,"ZL",10],["Havířov",49.78,18.43,"MS",11],["Kladno",50.147,14.103,"SC",12],["Most",50.503,13.636,"UL",13],["Opava",49.938,17.903,"MS",14],["Jihlava",49.396,15.591,"VY",15],["Frýdek-Místek",49.683,18.35,"MS",16],["Karviná",49.854,18.543,"MS",17],["Teplice",50.64,13.824,"UL",18],["Chomutov",50.46,13.418,"UL",19],["Děčín",50.773,14.196,"UL",20],["Karlovy Vary",50.231,12.872,"KV",21],["Jablonec nad Nisou",50.724,15.171,"LB",22],["Mladá Boleslav",50.411,14.906,"SC",23],["Prostějov",49.472,17.111,"OL",24],["Přerov",49.455,17.451,"OL",25],["Česká Lípa",50.686,14.538,"LB",26],["Třebíč",49.215,15.882,"VY",27],["Třinec",49.678,18.671,"MS",28],["Tábor",49.414,14.658,"JC",29],["Znojmo",48.856,16.049,"JM",30],["Kolín",50.028,15.2,"SC",31],["Příbram",49.69,14.01,"SC",32],["Cheb",50.08,12.374,"KV",33],["Písek",49.309,14.148,"JC",34],["Trutnov",50.561,15.913,"HK",35],["Kroměříž",49.298,17.393,"ZL",36],["Vsetín",49.339,17.996,"ZL",37],["Šumperk",49.965,16.97,"OL",38],["Uherské Hradiště",49.07,17.46,"ZL",39],["Břeclav",48.759,16.882,"JM",40],["Hodonín",48.849,17.132,"JM",41],["Litoměřice",50.534,14.132,"UL",42],["Nový Jičín",49.594,18.01,"MS",43],["Havlíčkův Brod",49.608,15.581,"VY",44],["Chrudim",49.951,15.795,"PA",45],["Strakonice",49.261,13.902,"JC",46],["Valašské Meziříčí",49.472,17.971,"ZL",47],["Kutná Hora",49.948,15.268,"SC",48],["Klatovy",49.395,13.295,"PL",49],["Sokolov",50.181,12.64,"KV",50],["Jindřichův Hradec",49.144,15.003,"JC",51],["Beroun",49.964,14.072,"SC",52],["Mělník",50.351,14.474,"SC",53],["Vyškov",49.278,16.999,"JM",54],["Žďár nad Sázavou",49.563,15.939,"VY",55],["Blansko",49.363,16.644,"JM",56],["Náchod",50.417,16.163,"HK",57],["Brandýs nad Labem",50.187,14.663,"SC",58],["Říčany",49.992,14.654,"SC",59],["Slaný",50.23,14.087,"SC",60],["Kralupy nad Vltavou",50.241,14.311,"SC",61],["Jičín",50.437,15.352,"HK",62],["Louny",50.357,13.797,"UL",63],["Rakovník",50.104,13.733,"SC",64],["Svitavy",49.756,16.468,"PA",65],["Uherský Brod",49.025,17.647,"ZL",66],["Rožnov pod Radhoštěm",49.458,18.143,"ZL",67],["Benešov",49.782,14.687,"SC",68],["Nymburk",50.186,15.042,"SC",69],["Pelhřimov",49.431,15.223,"VY",70],["Domažlice",49.44,12.93,"PL",71],["Ústí nad Orlicí",49.974,16.394,"PA",72],["Bruntál",49.988,17.465,"MS",73],["Český Krumlov",48.811,14.315,"JC",74],["Rokycany",49.743,13.595,"PL",75],["Tachov",49.795,12.634,"PL",76],["Prachatice",49.013,13.997,"JC",77],["Semily",50.602,15.336,"LB",78],["Jeseník",50.229,17.205,"OL",79],["Rychnov nad Kněžnou",50.163,16.275,"HK",80]];
const CZ_POLY = [[49.511,18.832],[49.491,18.596],[49.257,18.161],[49.065,18.086],[48.888,17.758],[48.828,17.483],[48.841,17.136],[48.599,16.953],[48.704,16.884],[48.796,16.544],[48.739,16.367],[48.755,16.057],[48.864,15.825],[49.001,14.993],[48.771,14.923],[48.747,14.786],[48.599,14.691],[48.626,14.489],[48.576,14.368],[48.579,14.19],[48.602,14.049],[48.692,13.989],[48.96,13.548],[48.956,13.441],[49.33,12.917],[49.329,12.813],[49.415,12.681],[49.74,12.391],[49.896,12.512],[50.098,12.208],[50.302,12.09],[50.288,12.175],[50.181,12.277],[50.393,12.549],[50.431,12.765],[50.406,12.943],[50.49,13.016],[50.51,13.181],[50.577,13.238],[50.622,13.375],[50.601,13.436],[50.705,13.557],[50.899,14.369],[51.002,14.256],[51.029,14.283],[50.994,14.546],[50.915,14.624],[50.856,14.614],[50.815,14.723],[50.887,14.983],[51.014,14.994],[50.959,15.259],[50.812,15.354],[50.74,15.731],[50.67,15.949],[50.612,16.007],[50.656,16.282],[50.621,16.36],[50.574,16.42],[50.517,16.379],[50.424,16.21],[50.367,16.334],[50.102,16.639],[50.237,16.99],[50.427,16.88],[50.378,17.152],[50.255,17.415],[50.307,17.702],[50.231,17.735],[50.157,17.589],[50.116,17.627],[49.983,17.831],[50.035,18.028],[49.914,18.305],[49.879,18.562],[49.758,18.595],[49.614,18.807],[49.511,18.832]];
function inPoly(la, lo, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [yi, xi] = ring[i], [yj, xj] = ring[j]; if ((yi > la) !== (yj > la) && lo < (xj - xi) * (la - yi) / (yj - yi) + xi) c = !c; } return c; }
// v Česku: vnútri obrysu a najbližšie mesto je české (obrys je hrubý, pri hranici rozhodne mesto)
function czTown(la, lo) {
  if (la == null || !inPoly(la, lo, CZ_POLY)) return null;
  let best = null, bd = 1e9;
  for (const t of CZ_TOWNS) { const d = Math.hypot(la - t[1], (lo - t[2]) * 0.66); if (d < bd) { bd = d; best = t; } }
  for (const t of TOWNS) if (Math.hypot(la - t[1], (lo - t[2]) * 0.66) < bd) return null;
  return {t: best, d: bd};
}
function krajOf(la, lo) {
  const cz = czTown(la, lo); if (cz) return cz.t[3];
  if (la == null || la < 47.72 || la > 49.62 || lo < 16.83 || lo > 22.57) return "XX";
  let best = "BA", bd = 1e9;
  for (const [k, v] of Object.entries(KRAJ_C)) { const d = Math.hypot(la - v[0], (lo - v[1]) * 0.66); if (d < bd) { bd = d; best = k; } }
  return best;
}
function townOf(la, lo) {
  const cz = czTown(la, lo); if (cz) return cz.d < 0.3 ? cz.t[0] : "";
  if (krajOf(la, lo) === "XX") return "";
  let best = "", bd = 1e9;
  for (const t of TOWNS) { const d = Math.hypot(la - t[1], (lo - t[2]) * 0.66); if (d < bd) { bd = d; best = t[0]; } }
  return bd < 0.3 ? best : "";
}
// prezývky a názvy tímov: bez neviditeľných znakov a vulgarizmov
const BAD = ["cigan","zid","buzn","teplos","kunda","curak","mrd","sukat","suka","retardo","pice","jebat","prdel","skurv","debilko","onan","kurev","nahy","sex","drog","heroin","pervers","pedof","kokotin","kokot","pica","picus","jeb","kurv","kurw","debil","chuj","hovno","srack","fuck","shit","bitch","nigg","negr","hitler","nazi","buzer","zmrd","retard","whore","porn","penis","vagin","kreten","idiot","sieg"];
function cleanName(v, max = 20) {
  let s = String(v || "").normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "").replace(/[<>"`]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  // azbuka a podobné znaky -> latinka, číslice -> písmená, zdvojené písmená zlúčiť (kooookot)
  const HG = {"а":"a","в":"b","с":"c","е":"e","н":"h","і":"i","ј":"j","к":"k","м":"m","о":"o","р":"p","т":"t","х":"x","у":"y","ѕ":"s","ԁ":"d","ɡ":"g","ո":"n","ս":"u","ν":"v","ο":"o","ρ":"p","τ":"t","α":"a","ε":"e","ι":"i","κ":"k","χ":"x","υ":"u","8":"b","6":"g","9":"g","2":"z"};
  // trieda a škola v mene (napr. „5.B ZŠ“, „3 B“, „gymnázium“) – chránime deti pred dohľadaním
  if (/(^|[^\p{L}\d])\d\s*\.?\s*\p{L}($|[^\p{L}])|(^|\s)z[sš](\s|$)|gymn|škol|skol|zakladn|základn/iu.test(s)) return null;
  let flat = s.toLowerCase().replace(/./gu, c => HG[c] || c).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/7/g, "t");
  flat = flat.replace(/x/g, "ch").replace(/ck/g, "k").replace(/ph/g, "f").replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
  if (BAD.some(w => flat.includes(w.replace(/(.)\1+/g, "$1")))) return null;
  return s;
}
// ✉️ vlastný text pozdravu: krátky, bez odkazov, kontaktov, triedy/školy a vulgarizmov (slovo po slove)
function cleanMsg(v) {
  const s = String(v || "").normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "").replace(/[<>"`\\{}]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (s.replace(/[^\p{L}]/gu, "").length < 2) return "";
  if (/https?:|www\.|\.(sk|cz|com|net|org|eu|io|me|ly|hu|pl|at|de|info|app)\b|@|\d[\d\s\-\/.]{5,}\d|instagram|insta\b|tiktok|snap|whats ?app|telegram|discord|facebook|messenger/i.test(s)) return "";
  for (const w of s.split(/[\s,;:!?.()\-–]+/)) if (w && !cleanName(w, 40)) return "";
  // „k u r v a“: písmená bez medzier, len dlhšie slová (krátke by vznikali náhodou na hraniciach slov)
  const flat = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
  if (BAD.some(w => w.length >= 5 && flat.includes(w.replace(/(.)\1+/g, "$1")))) return "";
  return s;
}
const plainTxt = (v, n) => String(v || "").normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f<>"`]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const VERSION = "v249";
// 🤖 automatické kontroly kvality a prehliadače bez človeka – nezapisujú sa do štatistík ani chýb
const ROBOT_UA = /HeadlessChrome|Chrome-Lighthouse|Lighthouse|sitespeed|Unlighthouse|pa11y|Playwright|PTST|k6\/|ZAP\b|OWASP|bot\b|crawler|spider/i;
const PLAYER_DATA_TABLES = [
  "wavewhy", "typeseq", "edcatch", "catches", "mayorm", "mayorhof", "heatp",
  "mission_waves", "relay_waves", "wavelog", "waveby", "maildel", "nicks",
  "subs", "tracks", "msgs", "queue", "tmembers", "pres", "momentby", "reports",
  "gcand", "xfer", "seen", "idday", "reminders", "streaks", "hidden", "mails",
  "pair_mirror", "refl", "hunt", "wrec", "masterwin", "yseen", "tenc", "wkres", "rivals"
];
const SKDAY = new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Bratislava", year: "numeric", month: "2-digit", day: "2-digit"});
const lc = v => String(v || "").normalize("NFKC").trim().toLocaleLowerCase("sk");
// IPv6: celý /64 blok je jeden človek (inak si útočník vie meniť adresu donekonečna)
const ipKey = ip => ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
const sameStr = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const round2 = v => v == null ? null : Math.round(Number(v) * 100) / 100;

function distKm(la1, lo1, la2, lo2) {
  const R = 6371, r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
// za koľko minút a ako blízko preletí lietadlo okolo bodu (plochá aproximácia, stačí na ~500 km)
// zoznam typov, ktoré hráč má (pre upozornenie „Nová kartička nad tebou“)
function cleanHave(list) {
  return JSON.stringify([...new Set(list.map(t => normalizeType(t)).filter(Boolean))].slice(0, 1500));
}
function approachMin(ac, la, lo) {
  const kx = 111.32 * Math.cos(la * Math.PI / 180), ky = 110.57;
  const x = (ac.lon - lo) * kx, y = (ac.lat - la) * ky;
  const v = (ac.gs || 0) * 1.852 / 60, tr = (ac.track || 0) * Math.PI / 180;
  const vx = v * Math.sin(tr), vy = v * Math.cos(tr);
  const now = Math.hypot(x, y);
  if (v < 1) return {t: null, d: now, now};
  const t = -(x * vx + y * vy) / (v * v);
  return {t, d: Math.hypot(x + vx * t, y + vy * t), now};
}

// v227: majstrovské výzvy týždňa (striedajú sa)
const MASTER = [{key: "trio", goal: 3}, {key: "ten", goal: 10}, {key: "rare", goal: 1}, {key: "days", goal: 5}];
const FOREIGN_TOWNS = [["Viedeň", 48.208, 16.373], ["Budapešť", 47.498, 19.040], ["Krakov", 50.065, 19.945], ["Katovice", 50.264, 19.024], ["Győr", 47.687, 17.650], ["Linz", 48.306, 14.286], ["Graz", 47.071, 15.439], ["Miškovec", 48.104, 20.791], ["Debrecín", 47.531, 21.627], ["Užhorod", 48.621, 22.288], ["Ľvov", 49.839, 24.029], ["Rzeszów", 50.041, 21.999], ["Vroclav", 51.108, 17.039], ["Salzburg", 47.809, 13.055], ["Mníchov", 48.137, 11.575], ["Drážďany", 51.050, 13.737], ["Varšava", 52.230, 21.012], ["Lodž", 51.759, 19.456], ["Záhreb", 45.815, 15.982], ["Ľubľana", 46.056, 14.506], ["Segedín", 46.253, 20.141], ["Pécs", 46.073, 18.233], ["Norimberg", 49.452, 11.077]];
const bearingDeg = (la1, lo1, la2, lo2) => { const r = Math.PI / 180, y = Math.sin((lo2 - lo1) * r) * Math.cos(la2 * r), x = Math.cos(la1 * r) * Math.sin(la2 * r) - Math.sin(la1 * r) * Math.cos(la2 * r) * Math.cos((lo2 - lo1) * r); return (Math.atan2(y, x) / r + 360) % 360; };
const compass = deg => ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"][Math.round(((deg % 360) + 360) % 360 / 45) % 8];
function nearPlace(la, lo) {
  let best = null;
  for (const t of [...TOWNS, ...CZ_TOWNS, ...FOREIGN_TOWNS]) { const km = distKm(la, lo, t[1], t[2]); if (!best || km < best.km) best = {km, n: t[0]}; }
  return best && best.km <= 30 ? best.n : "";
}
export class Sky extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.sql = ctx.storage.sql;
    this.env = env || {};
    this.sql.exec(`CREATE TABLE IF NOT EXISTS waves(day TEXT, hex TEXT, emoji TEXT, n INTEGER, PRIMARY KEY(day, hex, emoji));
      CREATE TABLE IF NOT EXISTS waveby(day TEXT, hex TEXT, id TEXT, PRIMARY KEY(day, hex, id));
      CREATE TABLE IF NOT EXISTS wavelog(day TEXT, hex TEXT, id TEXT, t INTEGER, k TEXT, PRIMARY KEY(day, hex, id));
      CREATE TABLE IF NOT EXISTS kraje(day TEXT, k TEXT, n INTEGER, PRIMARY KEY(day, k));
      CREATE TABLE IF NOT EXISTS totals(day TEXT PRIMARY KEY, n INTEGER);
      CREATE TABLE IF NOT EXISTS pres(id TEXT PRIMARY KEY, t INTEGER, k TEXT);
      CREATE TABLE IF NOT EXISTS nicks(id TEXT PRIMARY KEY, nick TEXT);
      CREATE TABLE IF NOT EXISTS subs(id TEXT PRIMARY KEY, sub TEXT, lat REAL, lon REAL, k TEXT, moment INTEGER, t INTEGER);
      CREATE TABLE IF NOT EXISTS tracks(id TEXT, cs TEXT, label TEXT, lat REAL, lon REAL, notified INTEGER DEFAULT 0, hex TEXT, t INTEGER, PRIMARY KEY(id, cs));
      CREATE TABLE IF NOT EXISTS msgs(id TEXT PRIMARY KEY, title TEXT, body TEXT, url TEXT, t INTEGER);
      CREATE TABLE IF NOT EXISTS queue(qid INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT);
      CREATE TABLE IF NOT EXISTS moments(day TEXT PRIMARY KEY, start INTEGER, sent INTEGER DEFAULT 0, n INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS momentby(day TEXT, id TEXT, PRIMARY KEY(day, id));
      CREATE TABLE IF NOT EXISTS planes(day TEXT, hex TEXT, call TEXT, type TEXT, dest TEXT, PRIMARY KEY(day, hex));
      CREATE TABLE IF NOT EXISTS towns(day TEXT, town TEXT, n INTEGER, PRIMARY KEY(day, town));
      CREATE TABLE IF NOT EXISTS mails(mid INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT, hex TEXT, id TEXT, nick TEXT, town TEXT, k TEXT, msg INTEGER, emoji TEXT, t INTEGER, delivered INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS maildel(mid INTEGER, id TEXT, PRIMARY KEY(mid, id));
      CREATE TABLE IF NOT EXISTS maildeliv(mid INTEGER, town TEXT, k TEXT, t INTEGER, seen INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS flt(fk TEXT PRIMARY KEY, day TEXT, call TEXT, hex TEXT, type TEXT, iata TEXT DEFAULT '', al TEXT DEFAULT '', orig TEXT DEFAULT '', dest TEXT DEFAULT '', oi TEXT DEFAULT '', di TEXT DEFAULT '', t0 INTEGER, t1 INTEGER, n INTEGER DEFAULT 0, rt INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS fltw(fk TEXT, town TEXT, emoji TEXT, n INTEGER, PRIMARY KEY(fk, town, emoji));
      CREATE INDEX IF NOT EXISTS flt_call ON flt(call, day);
      CREATE INDEX IF NOT EXISTS flt_iata ON flt(iata, day);
      CREATE INDEX IF NOT EXISTS flt_day ON flt(day, n);
      CREATE TABLE IF NOT EXISTS golden(day TEXT, seq INTEGER, hex TEXT, call TEXT, type TEXT, t INTEGER, wid TEXT, wnick TEXT, wk TEXT, wtown TEXT, wt INTEGER, state INTEGER DEFAULT 0, PRIMARY KEY(day, seq));
      CREATE TABLE IF NOT EXISTS teams(code TEXT PRIMARY KEY, name TEXT, t INTEGER);
      CREATE TABLE IF NOT EXISTS tmembers(id TEXT PRIMARY KEY, code TEXT, nick TEXT);
      CREATE TABLE IF NOT EXISTS tweek(code TEXT, wk TEXT, n INTEGER, PRIMARY KEY(code, wk));
      CREATE TABLE IF NOT EXISTS ids(id TEXT PRIMARY KEY, t INTEGER, iph TEXT);
      CREATE TABLE IF NOT EXISTS revoked_devices(key TEXT PRIMARY KEY, proof TEXT);
      CREATE TABLE IF NOT EXISTS rl(k TEXT PRIMARY KEY, w INTEGER, n INTEGER);
      CREATE TABLE IF NOT EXISTS friends(a TEXT, b TEXT, PRIMARY KEY(a, b));
      CREATE TABLE IF NOT EXISTS reminders(id TEXT, at INTEGER, title TEXT, body TEXT, PRIMARY KEY(id, at));
      CREATE TABLE IF NOT EXISTS catches(id TEXT, hex TEXT, t INTEGER, PRIMARY KEY(id, hex));
      CREATE TABLE IF NOT EXISTS relay_waves(id TEXT, hex TEXT, call TEXT, type TEXT, k TEXT, t INTEGER, other TEXT DEFAULT '', PRIMARY KEY(id, hex, t));
      CREATE INDEX IF NOT EXISTS relay_match ON relay_waves(hex, call, type, t);
      CREATE INDEX IF NOT EXISTS relay_time ON relay_waves(t);
      CREATE TABLE IF NOT EXISTS mission_weeks(week TEXT PRIMARY KEY, goal INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS mission_waves(week TEXT, id TEXT, day TEXT, hex TEXT, PRIMARY KEY(week, id, day, hex));
      CREATE TABLE IF NOT EXISTS heatp(m TEXT, cell TEXT, id TEXT, PRIMARY KEY(m, cell, id));
      CREATE TABLE IF NOT EXISTS typeseq(type TEXT, id TEXT, seq INTEGER, w INTEGER, k TEXT, town TEXT, t INTEGER, PRIMARY KEY(type, id));
      CREATE TABLE IF NOT EXISTS edcatch(ev TEXT, id TEXT, no INTEGER, type TEXT, t INTEGER, PRIMARY KEY(ev, id));
      CREATE TABLE IF NOT EXISTS wavewhy(id TEXT, t INTEGER, hex TEXT, type TEXT, el REAL, ok INTEGER, why TEXT);
      CREATE TABLE IF NOT EXISTS gifts(code TEXT PRIMARY KEY, id TEXT, type TEXT, t INTEGER, used TEXT);
      CREATE TABLE IF NOT EXISTS mayorhof(m TEXT, town TEXT, id TEXT, nick TEXT, n INTEGER, PRIMARY KEY(m, town));
      CREATE TABLE IF NOT EXISTS mayorm(m TEXT, town TEXT, id TEXT, n INTEGER, PRIMARY KEY(m, town, id));
      CREATE TABLE IF NOT EXISTS yagg(y TEXT, k TEXT, n INTEGER, PRIMARY KEY(y, k));
      CREATE TABLE IF NOT EXISTS yplane(y TEXT, hex TEXT, call TEXT, type TEXT, dest TEXT, n INTEGER, PRIMARY KEY(y, hex));
      CREATE INDEX IF NOT EXISTS pres_t ON pres(t);
      CREATE INDEX IF NOT EXISTS mails_dh ON mails(day, hex);
      CREATE TABLE IF NOT EXISTS seen(day TEXT, id TEXT, PRIMARY KEY(day, id));
      CREATE TABLE IF NOT EXISTS reports(name TEXT, id TEXT, t INTEGER, PRIMARY KEY(name, id));
      CREATE TABLE IF NOT EXISTS banned(name TEXT PRIMARY KEY, t INTEGER);
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS idday(day TEXT, id TEXT, town TEXT, k TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(day, id));
      CREATE TABLE IF NOT EXISTS funnel(day TEXT, step TEXT, n INTEGER, PRIMARY KEY(day, step));
      CREATE TABLE IF NOT EXISTS refs(pid TEXT PRIMARY KEY, n INTEGER);
      CREATE TABLE IF NOT EXISTS refl(id TEXT PRIMARY KEY, pid TEXT, t INTEGER, ok INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS refl_pid ON refl(pid, ok);
      CREATE TABLE IF NOT EXISTS hunt(id TEXT, ty TEXT, t INTEGER, nm TEXT, PRIMARY KEY(id, ty));
      CREATE TABLE IF NOT EXISTS wrec(wk TEXT, cat TEXT, id TEXT, v REAL, ty TEXT, t INTEGER, PRIMARY KEY(wk, cat, id));
      CREATE INDEX IF NOT EXISTS wrec_top ON wrec(wk, cat, v);
      CREATE TABLE IF NOT EXISTS masterwin(wk TEXT, id TEXT, t INTEGER, PRIMARY KEY(wk, id));
      CREATE TABLE IF NOT EXISTS tenc(type TEXT, id TEXT, n INTEGER, last INTEGER, PRIMARY KEY(type, id));
      CREATE TABLE IF NOT EXISTS wkres(wk TEXT, id TEXT, n INTEGER, ty INTEGER, dy INTEGER, place INTEGER, med INTEGER DEFAULT 0, PRIMARY KEY(wk, id));
      CREATE TABLE IF NOT EXISTS rivals(wk TEXT, id TEXT, rid TEXT, ok INTEGER DEFAULT 0, PRIMARY KEY(wk, id));
      CREATE INDEX IF NOT EXISTS wkres_id ON wkres(id);
      CREATE TABLE IF NOT EXISTS yseen(y TEXT, id TEXT, type TEXT, t INTEGER, PRIMARY KEY(y, id, type));
      CREATE TABLE IF NOT EXISTS errs(day TEXT, msg TEXT, n INTEGER, PRIMARY KEY(day, msg));
      CREATE INDEX IF NOT EXISTS tweek_wk ON tweek(wk, n);
      CREATE INDEX IF NOT EXISTS tmem_code ON tmembers(code);
      CREATE INDEX IF NOT EXISTS planes_hex ON planes(hex, day);
      CREATE INDEX IF NOT EXISTS mails_id ON mails(id);
      CREATE INDEX IF NOT EXISTS maildeliv_mid ON maildeliv(mid, seen);
      CREATE INDEX IF NOT EXISTS subs_t ON subs(t);
      CREATE INDEX IF NOT EXISTS ids_t ON ids(t);
      CREATE TABLE IF NOT EXISTS gcand(day TEXT, seq INTEGER, id TEXT, nick TEXT, k TEXT, town TEXT, t INTEGER, PRIMARY KEY(day, seq, id));
      CREATE TABLE IF NOT EXISTS xfer(code TEXT PRIMARY KEY, id TEXT, data TEXT, t INTEGER);
      CREATE TABLE IF NOT EXISTS xfer_receipts(code TEXT PRIMARY KEY, id TEXT NOT NULL, proof TEXT NOT NULL, ep INTEGER NOT NULL, t INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS pair_req(code TEXT PRIMARY KEY, viewer TEXT NOT NULL, owner TEXT, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS pair_view(viewer TEXT PRIMARY KEY, id TEXT NOT NULL, t INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS pair_mirror(id TEXT PRIMARY KEY, nick TEXT, types TEXT NOT NULL, n INTEGER, t INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS pair_view_id ON pair_view(id);
      CREATE TABLE IF NOT EXISTS player_accounts(id TEXT PRIMARY KEY, email_key TEXT NOT NULL UNIQUE, backup TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS account_codes(challenge TEXT PRIMARY KEY, email_key TEXT NOT NULL, id TEXT NOT NULL, mode TEXT NOT NULL, proof TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS account_codes_expiry ON account_codes(expires);
      CREATE TABLE IF NOT EXISTS sig(day TEXT, k TEXT, n INTEGER, PRIMARY KEY(day, k));
      CREATE INDEX IF NOT EXISTS seen_id ON seen(id);
      CREATE INDEX IF NOT EXISTS friends_b ON friends(b);
      CREATE INDEX IF NOT EXISTS wavelog_id ON wavelog(id);
      CREATE INDEX IF NOT EXISTS tracks_cs ON tracks(cs);
      CREATE INDEX IF NOT EXISTS tracks_t ON tracks(t);
      DROP INDEX IF EXISTS waves_day;
      DROP INDEX IF EXISTS friends_a;`);
    for (const q of ["ALTER TABLE ids ADD COLUMN ep INTEGER DEFAULT 0", "ALTER TABLE ids ADD COLUMN ls TEXT", "ALTER TABLE idday ADD COLUMN la REAL", "ALTER TABLE idday ADD COLUMN lo REAL", "ALTER TABLE idday ADD COLUMN pla REAL", "ALTER TABLE idday ADD COLUMN plo REAL", "ALTER TABLE idday ADD COLUMN pt INTEGER",
      "ALTER TABLE wavelog ADD COLUMN lg INTEGER DEFAULT 0", "ALTER TABLE tmembers ADD COLUMN jt INTEGER DEFAULT 0", "ALTER TABLE nicks ADD COLUMN lc TEXT", "ALTER TABLE nicks ADD COLUMN ttl TEXT", "ALTER TABLE nicks ADD COLUMN edited INTEGER NOT NULL DEFAULT 0", "ALTER TABLE nicks ADD COLUMN adm INTEGER DEFAULT 0", "ALTER TABLE teams ADD COLUMN lc TEXT",
      "ALTER TABLE tmembers ADD COLUMN lc TEXT", "ALTER TABLE mails ADD COLUMN lc TEXT", "ALTER TABLE mails ADD COLUMN txt TEXT DEFAULT ''", "ALTER TABLE mails ADD COLUMN rep INTEGER DEFAULT 0", "ALTER TABLE ids ADD COLUMN kid INTEGER DEFAULT 0", "ALTER TABLE reports ADD COLUMN why TEXT", "ALTER TABLE banned ADD COLUMN why TEXT", "ALTER TABLE banned ADD COLUMN ok INTEGER DEFAULT 0", "ALTER TABLE ids ADD COLUMN pid TEXT", "CREATE INDEX IF NOT EXISTS ids_pid ON ids(pid)"]) { try { this.sql.exec(q); } catch (e) {} }
    try { this.sql.exec("CREATE INDEX IF NOT EXISTS nicks_lc ON nicks(lc); CREATE INDEX IF NOT EXISTS teams_lc ON teams(lc); CREATE INDEX IF NOT EXISTS tmem_lc ON tmembers(lc); CREATE INDEX IF NOT EXISTS mails_lc ON mails(lc); CREATE INDEX IF NOT EXISTS wavelog_lg ON wavelog(day, lg); CREATE INDEX IF NOT EXISTS tracks_nc ON tracks(notified, chk)"); } catch (e) {}
    // jednorazové doplnenie normalizovaných mien a vymazanie IP odtlačkov z účtov
    if (!this.row("SELECT 1 AS x FROM meta WHERE k='mig3'")) {
      for (const [t, c, key] of [["nicks", "nick", "id"], ["teams", "name", "code"], ["tmembers", "nick", "id"], ["mails", "nick", "mid"]])
        for (const r of this.sql.exec(`SELECT ${key} AS k, ${c} AS v FROM ${t}`).toArray()) this.sql.exec(`UPDATE ${t} SET lc=? WHERE ${key}=?`, lc(r.v), r.k);
      this.sql.exec("UPDATE ids SET iph=''");
      this.sql.exec("UPDATE tmembers SET jt=0 WHERE jt IS NULL");
      this.sql.exec("INSERT INTO meta(k, v) VALUES('mig3', '1')");
    }
    try { this.sql.exec("ALTER TABLE tracks ADD COLUMN chk INTEGER DEFAULT 0"); } catch (e) {}
    try { this.sql.exec("CREATE INDEX IF NOT EXISTS tracks_nc ON tracks(notified, chk)"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE wavelog ADD COLUMN pid TEXT"); } catch (e) {}
    // skryté mená: komu sme meno skryli (aby sa to dozvedel a mohol sa odvolať)
    this.sql.exec("CREATE TABLE IF NOT EXISTS hidden(id TEXT PRIMARY KEY, name TEXT, t INTEGER, appeal INTEGER DEFAULT 0)");
    try { this.sql.exec("ALTER TABLE banned ADD COLUMN appeal INTEGER DEFAULT 0"); } catch (e) {}
    try { this.sql.exec("CREATE INDEX IF NOT EXISTS wavelog_pid ON wavelog(pid, day)"); } catch (e) {}
    for (const c of ["type TEXT", "reg TEXT", "el REAL", "ok INTEGER", "shiny INTEGER"]) try { this.sql.exec("ALTER TABLE catches ADD COLUMN " + c); } catch (e) {}
    try { this.sql.exec("ALTER TABLE golden ADD COLUMN crew INTEGER"); } catch (e) {}
    for (const column of ["title TEXT", "body TEXT", "url TEXT", "created INTEGER", "expires INTEGER", "next INTEGER DEFAULT 0", "attempts INTEGER DEFAULT 0", "sent INTEGER DEFAULT 0", "sending INTEGER DEFAULT 0"]) {
      try { this.sql.exec("ALTER TABLE queue ADD COLUMN " + column); } catch (e) {}
    }
    this.sql.exec("CREATE INDEX IF NOT EXISTS queue_due ON queue(sent, next)");
    // Adresné väzby len na doručenie a výmaz. Staré záznamy nechávame bez vymysleného vlastníka.
    for (const [table, column] of [["maildeliv","recipient"],["relay_waves","partner"],["msgs","source"],["queue","source"]]) {
      try { this.sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT`); }
      catch (error) { if (!/duplicate column/i.test(String(error))) throw error; }
      this.sql.exec(`CREATE INDEX IF NOT EXISTS ${table}_${column} ON ${table}(${column}) WHERE ${column} IS NOT NULL`);
    }
    this.sql.exec("CREATE INDEX IF NOT EXISTS queue_inbox ON queue(id, qid)");
    if (!this.getMeta("push-queue-v102")) {
      const migrate = () => {
        this.sql.exec("DELETE FROM queue WHERE title IS NULL AND qid NOT IN (SELECT MAX(qid) FROM queue WHERE title IS NULL GROUP BY id)");
        this.sql.exec("UPDATE queue SET title=(SELECT title FROM msgs WHERE msgs.id=queue.id), body=(SELECT body FROM msgs WHERE msgs.id=queue.id), url=(SELECT url FROM msgs WHERE msgs.id=queue.id), created=(SELECT t FROM msgs WHERE msgs.id=queue.id), expires=(SELECT t+900000 FROM msgs WHERE msgs.id=queue.id) WHERE title IS NULL");
        this.sql.exec("DELETE FROM queue WHERE title IS NULL OR expires<=?", Date.now());
        this.setMeta("push-queue-v102", "1");
      };
      if (this.ctx.storage.transactionSync) this.ctx.storage.transactionSync(migrate);
      else migrate();
    }
    try { this.sql.exec("ALTER TABLE subs ADD COLUMN streak INTEGER DEFAULT 1"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE subs ADD COLUMN leg INTEGER DEFAULT 1"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE subs ADD COLUMN nt INTEGER DEFAULT 1"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE subs ADD COLUMN have TEXT"); } catch (e) {}
    for (const c of ["lang TEXT", "wk INTEGER DEFAULT 1", "hunt INTEGER DEFAULT 1", "am INTEGER DEFAULT 0", "ov INTEGER DEFAULT 0"]) try { this.sql.exec("ALTER TABLE subs ADD COLUMN " + c); } catch (e) {}
    this.sql.exec("CREATE TABLE IF NOT EXISTS streaks(id TEXT PRIMARY KEY, n INTEGER, day TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS duelres(pid TEXT, t INTEGER, n TEXT, res TEXT)");
    // denný archív súhrnných štatistík (bez ID) – surové tabuľky sa mažú po 7–35 dňoch, súhrn ostáva 400 dní
    this.sql.exec("CREATE TABLE IF NOT EXISTS daily(day TEXT PRIMARY KEY, v TEXT)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS catches_t ON catches(t)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS tenc_top ON tenc(type, n DESC, last)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS typeseq_t ON typeseq(t)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS wavewhy_t ON wavewhy(t)");
    try { this.sql.exec("ALTER TABLE duelres ADD COLUMN src TEXT"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE teams ADD COLUMN owner TEXT"); } catch (e) {}
    this.sql.exec("CREATE INDEX IF NOT EXISTS duelres_t ON duelres(t)");
    if (!this.getMeta("privacy-v94")) {
      this.sql.exec("DELETE FROM errs; DELETE FROM funnel");
      this.setMeta("privacy-v94", "1");
    }
    try { this.sql.exec("CREATE INDEX IF NOT EXISTS typeseq_id ON typeseq(id)"); } catch (e) {}
    try { this.sql.exec("CREATE INDEX IF NOT EXISTS typeseq_k ON typeseq(k, id)"); } catch (e) {}
  }
  day(t = Date.now()) { return SKDAY.format(new Date(t)); }
  // meno prejde filtrom aj zoznamom nahlásených mien
  nm(v, max = 20) { const s = cleanName(v, max); if (!s) return null; return this.row("SELECT 1 AS x FROM banned WHERE name=?", lc(s)) ? null : s; }
  // v248: 🗼 titul správcu hry – viazaný na účet (nie na prezývku), dáva sa len v /admin; von ide iba príznak adm
  staffIds() { return this._staff || (this._staff = new Set(this.sql.exec("SELECT n.id FROM nicks n LEFT JOIN ids i ON i.id=n.id WHERE n.adm=1 AND COALESCE(i.kid,0)=0 AND COALESCE(n.lc,'')<>'spotter'").toArray().map(r => r.id))); }
  adm(id) { return id && this.staffIds().has(id) ? {adm: 1} : {}; }
  // prezývku správcu nemôže používať nikto iný
  nickTaken(id, nick) { return !!nick && this.staffIds().size > 0 && !!this.row("SELECT 1 AS x FROM nicks WHERE adm=1 AND lc=? AND id<>?", lc(nick), id); }
  nmOf(id, v) { const n = this.nm(v); return n && this.nickTaken(id, n) ? null : n; }
  async adminStaff(action, b, iph) {
    if (!this.rate("admin:staff:" + iph, 40, 60e3)) return json({error: "rate"}, 429);
    if (action !== "set" && action !== "clear") return json({error: "bad"}, 400);
    const q = typeof b.target === "string" ? b.target.trim() : "";
    let rows;
    if (/^[A-Za-z0-9]{16}$/.test(q)) rows = this.sql.exec("SELECT id FROM ids WHERE pid=? LIMIT 2", q).toArray();
    else if (q.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) rows = this.sql.exec("SELECT i.id FROM player_accounts a JOIN ids i ON i.id=a.id WHERE a.email_key=? LIMIT 2", await this.accountDigest("acct-email:" + q.toLowerCase())).toArray();
    else return json({error: "target"}, 400);
    if (rows.length !== 1) return json({error: rows.length ? "ambiguous" : "notfound"}, rows.length ? 409 : 404);
    const id = rows[0].id;
    if (this.isKid(id)) return json({error: "kid"}, 400);
    const n = this.row("SELECT nick, lc FROM nicks WHERE id=?", id);
    if (!n || !n.nick || n.lc === "spotter") return json({error: "nonick"}, 400);
    this.sql.exec("UPDATE nicks SET adm=? WHERE id=?", action === "set" ? 1 : 0, id);
    this._staff = null; this._champs = null; this.cstat?.clear(); this.mayorC?.clear();
    return json({ok: true, nick: n.nick, adm: action === "set"});
  }
  getMeta(k) { const r = this.row("SELECT v FROM meta WHERE k=?", k); return r ? r.v : null; }
  setMeta(k, v) { this.sql.exec("INSERT INTO meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, String(v)); }
  // týždenný súhrn (bez osobných údajov)
  weekly(wk) {
    const end = new Date(Date.parse(wk) + 7 * 86400e3).toISOString().slice(0, 10);
    const sum = q => (this.row(q, wk, end) || {s: 0}).s || 0;
    const waves = sum("SELECT SUM(n) AS s FROM totals WHERE day >= ? AND day < ?");
    const kraj = this.row("SELECT k, SUM(n) AS s FROM kraje WHERE day >= ? AND day < ? AND k <> 'XX' GROUP BY k ORDER BY s DESC LIMIT 1", wk, end);
    const town = this.row("SELECT town, SUM(n) AS s FROM towns WHERE day >= ? AND day < ? GROUP BY town ORDER BY s DESC LIMIT 1", wk, end);
    const top = this.row("SELECT hex, COUNT(*) AS s FROM wavelog WHERE day >= ? AND day < ? AND lg=1 GROUP BY hex ORDER BY s DESC LIMIT 1", wk, end);
    const pl = top ? this.row("SELECT call, type, dest FROM planes WHERE hex=? ORDER BY day DESC LIMIT 1", top.hex) : null;
    const team = this.row("SELECT t.name, w.n FROM tweek w JOIN teams t ON t.code = w.code WHERE w.wk=? ORDER BY w.n DESC LIMIT 1", wk);
    const users = (this.row("SELECT COUNT(DISTINCT id) AS c FROM seen WHERE day >= ? AND day < ?", wk, end) || {c: 0}).c;
    const fresh = (this.row("SELECT COUNT(*) AS c FROM ids WHERE t >= ? AND t < ?", Date.parse(wk), Date.parse(end)) || {c: 0}).c;
    return {wk, waves, users, newUsers: fresh, kraj: kraj ? {k: kraj.k, n: kraj.s} : null, town: town ? {name: town.town, n: town.s} : null, plane: top ? {hex: top.hex, n: top.s, call: pl && pl.call, type: pl && pl.type, dest: pl && pl.dest} : null, team: team ? {name: team.name, n: team.n} : null};
  }
  async postWeekly(r) {
    const e = this.env; if (!e.TG_TOKEN || !e.TG_CHAT) return true;
    const KN = {BA: "Bratislavský", TT: "Trnavský", TN: "Trenčiansky", NR: "Nitriansky", ZA: "Žilinský", BB: "Banskobystrický", PO: "Prešovský", KE: "Košický", PH: "Pražský", SC: "Středočeský", JC: "Jihočeský", PL: "Plzeňský", KV: "Karlovarský", UL: "Ústecký", LB: "Liberecký", HK: "Královéhradecký", PA: "Pardubický", VY: "Vysočina", JM: "Jihomoravský", OL: "Olomoucký", ZL: "Zlínský", MS: "Moravskoslezský"};
    const text = `✈️ Čo to letí? – týždeň od ${r.wk}\n👋 ${r.waves} mávnutí, ${r.users} spotterov (${r.newUsers} nových)` +
      (r.kraj ? `\n🏆 Najviac mával ${KN[r.kraj.k] || r.kraj.k} kraj (${r.kraj.n})` : "") + (r.town ? `\n🏙️ Mesto týždňa: ${r.town.name}` : "") +
      (r.plane ? `\n🥇 Lietadlo týždňa: ${r.plane.call || r.plane.hex}${r.plane.dest ? " → " + r.plane.dest : ""} (${r.plane.n}× zamávané)` : "") + (r.team ? `\n👥 Tím týždňa: ${r.team.name}` : "") +
      "\n\nPozri hore 👉 https://cotoleti.app/";
    return this.telegram(text);
  }
  async telegram(text) {
    const e = this.env;
    if (!e.TG_TOKEN || !e.TG_CHAT) return true;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 5000);
    try {
      const r = await fetch(`https://api.telegram.org/bot${e.TG_TOKEN}/sendMessage`, {method: "POST", signal: ctl.signal,
        headers: {"Content-Type": "application/json"}, body: JSON.stringify({chat_id: e.TG_CHAT, text})});
      return r.ok && (await r.json()).ok === true;
    } catch (error) { return false; }
    finally { clearTimeout(timer); }
  }
  // spoločná časť pre všetkých – počíta sa raz za 10 s, nie pri každej požiadavke
  snap(d, now) {
    if (this._gameSnap && this._gameSnap.d === d && now - this._gameSnap.at < 10e3) return this._gameSnap.v;
      const active = (this.row("SELECT COUNT(*) AS c FROM pres WHERE t > ?", now - 3 * 60e3) || {c: 0}).c;
      const kraje = this.sql.exec("SELECT k, n FROM kraje WHERE day = ? ORDER BY n DESC", d).toArray();
      const krajeWeek = this.sql.exec("SELECT k, SUM(n) AS n FROM kraje WHERE day >= ? GROUP BY k ORDER BY n DESC", this.week()).toArray();
      const wavesToday = (this.row("SELECT n FROM totals WHERE day = ?", d) || {n: 0}).n;
      const allTime = (this.row("SELECT SUM(n) AS s FROM totals") || {s: 0}).s || 0;
      const rec = this.row("SELECT day, n FROM totals WHERE day < ? ORDER BY n DESC LIMIT 1", d);
      const towns = this.sql.exec("SELECT town, n FROM towns WHERE day=? ORDER BY n DESC LIMIT 10", d).toArray();
      // menšie mestá (bez 10 najväčších) – aby mali šancu aj menšie miesta
      const townsSmall = this.sql.exec(`SELECT town, n FROM towns WHERE day=? AND town NOT IN (${BIG_TOWNS.map(() => "?").join(",")}) ORDER BY n DESC LIMIT 10`, d, ...BIG_TOWNS).toArray();
      // kraje na hráča: priemer mávnutí na aktívneho spottera (aspoň 3 hráči)
      const krajePP = this.sql.exec("SELECT k, SUM(n) AS s, COUNT(*) AS c FROM idday WHERE day=? AND n > 0 AND k <> 'XX' GROUP BY k HAVING c >= 3", d).toArray().map(r => ({k: r.k, n: Math.round(r.s / r.c * 10) / 10, p: r.c})).sort((a, b) => b.n - a.n);
      const g = this.goldenNow(d);
      const golden = g ? {seq: g.seq, hex: g.hex, call: g.call, type: g.type, t: g.t, state: g.state, crew: g.crew || 0} : null;
      const wk = this.week();
      const teamsTop = this.sql.exec("SELECT t.code, t.name, w.n FROM tweek w JOIN teams t ON t.code = w.code WHERE w.wk=? ORDER BY w.n DESC LIMIT 10", wk).toArray();
      // najzamávanejšie lietadlo týždňa
      if (!this._wk || now - this._wk.at > 5 * 60e3) {
        const top = this.row("SELECT hex, COUNT(*) AS s FROM wavelog WHERE day >= ? AND lg=1 GROUP BY hex ORDER BY s DESC LIMIT 1", wk);
        this._wk = {at: now, v: top ? {...(this.row("SELECT call, type, dest FROM planes WHERE hex=? ORDER BY day DESC LIMIT 1", top.hex) || {}), hex: top.hex, n: top.s} : null};
      }
      const weekTop = this._wk.v;
      const m = this.moment(d), mo = {start: m.start, end: m.start + MOMENT_MS, n: m.n, live: now >= m.start && now < m.start + MOMENT_MS, past: now >= m.start + MOMENT_MS};
      if (!mo.live && !mo.past) delete mo.start; // čas momentu neprezrádzame vopred
      // hráči, ktorí za posledných 7 dní aspoň raz zamávali – appka podľa toho skryje súťaže pri malej komunite
      const players7 = (this.row("SELECT COUNT(DISTINCT id) AS c FROM wavelog WHERE day >= ?", this.day(now - 7 * 86400e3)) || {c: 0}).c;
      const land = this.landDuel(now);
      const v = {active, players7, wavesToday, allTime, record: rec ? {day: rec.day, n: rec.n} : null, kraje, krajeWeek, krajePP, moment: mo, towns, townsSmall, golden, teamsTop, weekTop, land};
    this._gameSnap = {d, at: now, v};
    return v;
  }
  // v226: 🇸🇰 vs 🇨🇿 – overené ligové mávnutia na hráča za týždeň (len súčty, bez hráčov); výsledok týždňa ostáva v meta
  landDuel(now) {
    if (this._land && now - this._land.at < 5 * 60e3) return this._land.v;
    const wk = this.week(now), cz = KRAJE.slice(8, 22), q = cz.map(() => "?").join(",");
    const side = (inCz) => {
      const r = this.row(`SELECT SUM(n) AS s, COUNT(DISTINCT id) AS c FROM idday WHERE day >= ? AND n > 0 AND k <> 'XX' AND k ${inCz ? "" : "NOT "}IN (${q})`, wk, ...cz) || {};
      const w = r.s || 0, p = r.c || 0;
      return {w, p, avg: p ? Math.round(w / p * 10) / 10 : 0};
    };
    const sk = side(false), cs = side(true);
    this.setMeta("land:" + wk, JSON.stringify({sk, cz: cs}));
    const prevRaw = JSON.parse(this.getMeta("land:" + this.week(now - 7 * 86400e3)) || "null");
    const winner = x => !x || !x.sk.p || !x.cz.p || x.sk.avg === x.cz.avg ? null : x.sk.avg > x.cz.avg ? "sk" : "cz";
    const v = {wk, sk, cz: cs, prev: winner(prevRaw)};
    this._land = {at: now, v};
    return v;
  }
  cleanup(d, now) {
        this.sql.exec("DELETE FROM pres WHERE t < ?", now - 15 * 60e3);
        this.sql.exec("DELETE FROM waveby WHERE day < ?", d);
        const old = new Date(now - 8 * 86400e3).toISOString().slice(0, 10);
        this.sql.exec("DELETE FROM waves WHERE day < ?", old);
        this.sql.exec("DELETE FROM wavelog WHERE day < ?", old);
        this.sql.exec("DELETE FROM relay_waves WHERE t < ? OR (other='' AND partner IS NULL AND t < ?)", now - 30 * 86400e3, now - 35 * 60e3);
        const oldestMission = this.week(now - 14 * 86400e3);
        this.sql.exec("DELETE FROM mission_waves WHERE week < ?", oldestMission);
        this.sql.exec("DELETE FROM mission_weeks WHERE week < ?", oldestMission);
        this.ensureMissionWeek(this.week(now));
        this.sql.exec("DELETE FROM momentby WHERE day < ?", old);
        for (const t of ["planes", "towns", "mails", "kraje"]) this.sql.exec(`DELETE FROM ${t} WHERE day < ?`, old);
        // ✈️ mávnutia pre cestujúcich (len počty a mestá) – 31 dní
        { const fold = new Date(now - 31 * 86400e3).toISOString().slice(0, 10);
          this.sql.exec("DELETE FROM fltw WHERE fk IN (SELECT fk FROM flt WHERE day < ?)", fold); this.sql.exec("DELETE FROM flt WHERE day < ?", fold); }
        this.sql.exec("DELETE FROM heatp WHERE m < ?", new Date(Date.now() - 70 * 86400e3).toISOString().slice(0, 7));
        const mm = (this.row("SELECT MIN(mid) AS m FROM mails") || {}).m; const mmin = mm == null ? 1e15 : mm;
        this.sql.exec("DELETE FROM maildel WHERE mid < ?", mmin); this.sql.exec("DELETE FROM maildeliv WHERE mid < ?", mmin);
        this.sql.exec("DELETE FROM xfer WHERE t < ?", now - 10 * 60e3);
        this.sql.exec("DELETE FROM xfer_receipts WHERE t < ?", now - 86400e3);
        this.sql.exec("DELETE FROM account_codes WHERE expires<=?", now);
        this.sql.exec("DELETE FROM gcand WHERE day < ?", old);
        this.sql.exec("DELETE FROM msgs WHERE t < ?", now - 30 * 86400e3);
        this.sql.exec("DELETE FROM sig WHERE day < ?", new Date(now - 14 * 86400e3).toISOString().slice(0, 10));
        const yr = this.day(now - 365 * 86400e3);
        const inactive = this.sql.exec("SELECT id, pid FROM ids WHERE pid IS NOT NULL AND COALESCE(ls, '') < ? AND t < ? LIMIT 100", yr, now - 365 * 86400e3).toArray();
        for (const account of inactive) {
          const erase = () => this.erasePlayerData(account.id, account.pid);
          if (this.ctx.storage.transactionSync) this.ctx.storage.transactionSync(erase);
          else erase();
        }
        this.sql.exec("DELETE FROM duelres WHERE t < ?", now - 3 * 86400e3);
        this.sql.exec("DELETE FROM gifts WHERE used IS NULL AND t < ?", now - 14 * 86400e3);
        if (this.getMeta("catchClean") !== d) { this.setMeta("catchClean", d); this.sql.exec("DELETE FROM catches WHERE id NOT IN (SELECT id FROM ids)"); // 🏛️ uzávierka mesiaca: víťaz každého mesta ide do siene slávy a dostane odznak + upozornenie
          for (const w of this.sql.exec("SELECT m, town, id, MAX(n) AS n FROM mayorm WHERE m < ? GROUP BY m, town", d.slice(0, 7)).toArray()) {
            if (!w.n) continue; const nk = this.row("SELECT nick FROM nicks WHERE id=?", w.id), kid = this.isKid(w.id);
            this.sql.exec("INSERT OR IGNORE INTO mayorhof(m, town, id, nick, n) VALUES(?, ?, ?, ?, ?)", w.m, w.town, w.id, kid || !nk ? "Spotter" : nk.nick, w.n);
            if (!kid && this.row("SELECT 1 AS x FROM subs WHERE id=?", w.id)) this.notify(w.id, "🏛️ Si Starosta oblohy!", w.town + " – najaktívnejší spotter mesiaca (" + w.n + " 👋)", "./", true);
          }
          this.sql.exec("DELETE FROM mayorm WHERE m < ?", d.slice(0, 7)); this.sql.exec("DELETE FROM meta WHERE k LIKE 'la:%' AND k < ?", "la:" + d); this.sql.exec("DELETE FROM meta WHERE k LIKE 'land:%' AND k < ?", "land:" + this.week(now - 15 * 86400e3)); this.sql.exec("DELETE FROM wrec WHERE wk < ?", this.week(now - 15 * 86400e3)); this.sql.exec("DELETE FROM masterwin WHERE wk < ?", this.week(now - 15 * 86400e3)); this.sql.exec("DELETE FROM wavewhy WHERE t < ?", now - 7 * 86400e3); }
        if (this.getMeta("rlDay") !== d) { this.setMeta("rlDay", d); this.sql.exec("DELETE FROM rl"); this.sql.exec("DELETE FROM idday WHERE day < ?", old); this.sql.exec("UPDATE idday SET pla=NULL, plo=NULL, pt=NULL WHERE day < ? AND pt IS NOT NULL", d); }
        this.sql.exec("DELETE FROM funnel WHERE day < ?", new Date(now - 60 * 86400e3).toISOString().slice(0, 10));
        this.sql.exec("DELETE FROM errs WHERE day < ?", new Date(now - 14 * 86400e3).toISOString().slice(0, 10));
        this.sql.exec("DELETE FROM subs WHERE t < ?", now - 90 * 86400e3);
        this.sql.exec("DELETE FROM seen WHERE day < ?", new Date(now - 35 * 86400e3).toISOString().slice(0, 10));
        this.sql.exec("DELETE FROM reports WHERE t < ?", now - 30 * 86400e3);
  }
  // 🔐 správca: po 8 zlých kľúčoch z jednej siete (alebo 300 zo všetkých) za 15 min sa ďalšie pokusy odmietnu – kľúč sa nedá hádať
  adminGate(u, req, bodyKey, iph) {
    const f = this.admFail || (this.admFail = new Map()), w = Math.floor(Date.now() / 900e3), key = (iph || "?") + ":" + w, all = "*:" + w;
    if ((f.get(key) || 0) >= 8 || (f.get(all) || 0) >= 300) { this.bump("401admin"); return json({error: "locked", retry: 900}, 429, {"Retry-After": "900"}); }
    if (this.admin(u, req, bodyKey)) return null;
    if (f.size > 5000) f.clear();
    f.set(key, (f.get(key) || 0) + 1); f.set(all, (f.get(all) || 0) + 1); this.bump("401admin");
    return json({error: "auth", configured: !!this.env.ADMIN_KEY, keyReceived: !!((req.headers.get("x-admin-key")) || bodyKey)}, 401);
  }
  admin(u, req, bodyKey) { const k = this.env.ADMIN_KEY; return !!k && sameStr(k, (req && req.headers.get("x-admin-key")) || bodyKey || ""); }
  async adminErasePlayer(action, b, iph, now) {
    // Správcovský kľúč už bol overený; bez hromadného výberu, prezývky alebo interného ID.
    if (!this.rate("admin:erase:" + iph, 40, 60e3)) return json({error: "rate"}, 429);
    const tickets = this._eraseTickets || (this._eraseTickets = new Map());
    for (const [k,v] of tickets) if (now >= v.until) tickets.delete(k);
    if (action === "prepare") {
      const q = typeof b.target === "string" ? b.target.trim() : "";
      if (q.length > 254) return json({error:"target"},400);
      let rows;
      if (/^[A-Za-z0-9]{16}$/.test(q)) {
        rows = this.sql.exec("SELECT id,pid,t,ep FROM ids WHERE pid=? LIMIT 2",q).toArray();
      } else if (q.includes("@") && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) {
        const key = await this.accountDigest("acct-email:" + q.toLowerCase());
        rows = this.sql.exec("SELECT i.id,i.pid,i.t,i.ep FROM player_accounts a JOIN ids i ON i.id=a.id WHERE a.email_key=? LIMIT 2",key).toArray();
      } else return json({error:"target"},400);
      if (rows.length !== 1) return json({error:rows.length?"ambiguous":"notfound"},rows.length?409:404);
      const {id,t,ep}=rows[0], pid=rows[0].pid || await this.pid(id);
      const info=this.row("SELECT i.t AS created,i.ls AS lastSeen,i.kid AS kid,n.nick AS nick,a.id IS NOT NULL AS linked,(SELECT COUNT(*) FROM typeseq WHERE id=i.id) AS types FROM ids i LEFT JOIN nicks n ON i.id=n.id LEFT JOIN player_accounts a ON i.id=a.id WHERE i.id=? AND i.t=? AND COALESCE(i.ep,0)=?",id,t,ep||0);
      if(!info)return json({error:"changed"},409);
      if(tickets.size>=100)tickets.delete(tickets.keys().next().value);
      const nonce=crypto.randomUUID(),until=Date.now()+5*60e3;
      tickets.set(nonce,{id,pid,t,ep:ep||0,until,done:false});
      return json({ok:true,nonce,expires:until,account:{pid,...info}});
    }
    if(action!=="execute"||typeof b.nonce!=="string"||b.nonce.length!==36)return json({error:"confirm"},400);
    const ticket=tickets.get(b.nonce);
    if(!ticket||b.confirm!=="ZMAZAŤ "+ticket.pid)return json({error:"confirm"},400);
    if(ticket.done)return json({ok:true,pid:ticket.pid});
    const {id,pid,t,ep,until}=ticket;
    const key=await this.revokedKey(id),proof=await this.revokedKey(id,await this.tokE(id,ep));
    const erase=()=>{
      if(Date.now()>=until||tickets.get(b.nonce)!==ticket)return false;
      if(ticket.done)return true;
      if(!this.row("SELECT 1 AS x FROM ids WHERE id=? AND t=? AND COALESCE(ep,0)=?",id,t,ep))return false;
      this.sql.exec("INSERT OR REPLACE INTO revoked_devices(key,proof) VALUES(?,?)",key,proof);
      this.erasePlayerData(id,pid);
      return true;
    };
    if(!(this.ctx.storage.transactionSync ? this.ctx.storage.transactionSync(erase) : erase()))return json({error:"changed"},409);
    ticket.done=true;ticket.id="";
    return json({ok:true,pid});
  }
  flags() { try { return {santaPush: true, sunWave: true, edPush: true, social: "full", hideMil: false, ...JSON.parse(this.getMeta("flags") || "{}")}; } catch (e) { return {santaPush: true, sunWave: true, social: "full"}; } }
  // upozornenie majiteľovi na Telegram (max 1× za 6 h pre daný typ)
  async alert(kind, text) {
    const e = this.env; if (!e.TG_TOKEN || !e.TG_CHAT) return;
    const key = "al:" + kind, last = Number(this.getMeta(key) || 0);
    if (Date.now() - last < 6 * 3600e3) return;
    if (await this.telegram("⚠️ Čo to letí? – " + text)) this.setMeta(key, Date.now());
    else this.bump("telegram_fail");
  }
  week(t = Date.now()) { const d = new Date(this.day(t) + "T12:00:00Z"); const day = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - day * 86400e3).toISOString().slice(0, 10); }
  ensureMissionWeek(week) {
    const configured = Number(this.getMeta("mission_goal") || 0);
    if (!configured) return 0;
    const started = this.row("SELECT goal FROM mission_weeks WHERE week=?", week);
    if (started) return started.goal;
    // -1 = automaticky podľa komunity: 8 overených mávnutí na aktívneho hráča za minulý týždeň, aspoň 20
    let goal = configured;
    if (configured === -1) {
      const from = new Date(Date.parse(week + "T00:00:00Z") - 7 * 86400e3).toISOString().slice(0, 10);
      const active = (this.row("SELECT COUNT(DISTINCT id) AS c FROM wavelog WHERE day>=? AND day<?", from, week) || {c: 0}).c;
      goal = Math.max(20, active * 8);
    }
    this.sql.exec("INSERT INTO mission_weeks(week, goal) VALUES(?, ?)", week, goal);
    return goal;
  }
  missionResult(week, goal, id) {
    const total = this.row("SELECT COUNT(*) AS n FROM mission_waves WHERE week=?", week).n;
    const mine = id ? this.row("SELECT COUNT(*) AS n FROM mission_waves WHERE week=? AND id=?", week, id).n : null;
    return {week, goal, total, mine};
  }
  weeklyMission(now, id = "") {
    const week = this.week(now), goal = this.ensureMissionWeek(week);
    if (!goal) return null;
    const previousWeek = new Date(Date.parse(week + "T12:00:00Z") - 7 * 86400e3).toISOString().slice(0, 10);
    const previous = this.row("SELECT goal FROM mission_weeks WHERE week=?", previousWeek);
    return {...this.missionResult(week, goal, id), previous: previous ? this.missionResult(previousWeek, previous.goal, id) : null};
  }
  relayEnabled() { return (this.env.RELAY_PILOT ?? "1") === "1"; }
  relayWave(id, hex, vp, k, now) {
    const call = cleanCs(vp.call);
    if (!/^[a-f0-9]{6}$/.test(hex) || !/^[A-Z]{3}[0-9]{1,4}[A-Z]?$/.test(call)
      || !vp.type || vp.priv || vp.mil || vp.late || !Object.hasOwn(KRAJ_C,k) || this.isKid(id)) return;
    const start = now - 35 * 60e3;
    if (this.row("SELECT 1 AS x FROM relay_waves WHERE id=? AND hex=? AND call=? AND t>=? LIMIT 1", id, hex, call, start)) return;
    const match = this.row(`SELECT id, k, t FROM relay_waves
      WHERE hex=? AND call=? AND type=? AND t BETWEEN ? AND ? AND k<>? AND id<>? AND other='' AND partner IS NULL
      ORDER BY t DESC LIMIT 1`, hex, call, vp.type, start, now - 120e3, k, id);
    if (!match) {
      this.sql.exec("INSERT OR IGNORE INTO relay_waves(id, hex, call, type, k, t) VALUES(?, ?, ?, ?, ?, ?)", id, hex, call, vp.type, k, now);
      return;
    }
    this.sql.exec("INSERT OR IGNORE INTO relay_waves(id, hex, call, type, k, t, other, partner) VALUES(?, ?, ?, ?, ?, ?, ?, ?)", id, hex, call, vp.type, k, now, match.k, match.id);
    this.sql.exec("UPDATE relay_waves SET other=?, partner=? WHERE id=? AND hex=? AND t=? AND other=''", k, id, match.id, hex, match.t);
  }
  relayCards(id, now) {
    if (!this.relayEnabled() || !id || this.isKid(id)) return [];
    return this.sql.exec("SELECT type, k, other, t FROM relay_waves WHERE id=? AND t>=? AND other<>'' ORDER BY t DESC LIMIT 24", id, now - 30 * 86400e3).toArray();
  }
  goldenNow(d) { return this.row("SELECT * FROM golden WHERE day=? ORDER BY seq DESC LIMIT 1", d); }
  async pickGolden(d, now) {
    const g = this.goldenNow(d), n = (this.row("SELECT COUNT(*) AS c FROM golden WHERE day=?", d) || {c: 0}).c;
    const h = new Date(now).getUTCHours();
    if (g && g.state === 0) {
      // žreb: 10 minút po prvom prihlásenom mávnutí (alebo keď lietadlo zmizne)
      const first = this.row("SELECT MIN(t) AS t, COUNT(*) AS c FROM gcand WHERE day=? AND seq=?", d, g.seq);
      // 🏆 Zlatá posádka: žiadny žreb – odmenu dostane každý, kto zamával; spoločný bonus pri 20+ ľuďoch
      const draw = c => { const all = this.sql.exec("SELECT id FROM gcand WHERE day=? AND seq=?", d, g.seq).toArray();
        this.sql.exec("UPDATE golden SET state=1, crew=?, wt=? WHERE day=? AND seq=?", all.length, now, d, g.seq);
        for (const w of all.slice(0, 2000)) this.notify(w.id, "🏆 Zlatá posádka: " + all.length + " " + (all.length === 1 ? "človek" : all.length < 5 ? "ľudia" : "ľudí"), all.length >= 20 ? "Spolu ste to dali – každý dostáva +25 bodov navyše!" : "Zlaté lietadlo odletelo. Tvoja zlatá kartička ostáva ✨", "./"); this.bump("gold_crew"); };
      // okno 40 minút – lietadlo preletí celé Slovensko, šancu má aj východ
      if (first && first.c && now - first.t >= 40 * 60e3) { draw(); return; }
      let ac = null;
      { const j = await this.adsb("hex/" + g.hex); if (!j) return; ac = (j.ac || j.aircraft || [])[0] || null; }
      const out = !ac || ac.alt_baro === "ground" || ac.lat < 46.8 || ac.lat > 50.6 || ac.lon < 15.2 || ac.lon > 23.8;
      this.setMeta("upstream", now);
      if (out || now - g.t > 3 * 3600e3) { if (first && first.c) draw(); else this.sql.exec("UPDATE golden SET state=2 WHERE day=? AND seq=?", d, g.seq); }
      return;
    }
    if (h < 6 || h > 19 || n >= 4 || (g && now - (g.wt || g.t) < 25 * 60e3)) return;
    let list = [];
    try { const j = await this.adsb("point/48.7/19.5/160"); if (!j) return; list = (j.ac || j.aircraft || []).filter(a => !(a.dbFlags & 13) && !/^7[567]00$/.test(a.squawk || "") && !(a.emergency && a.emergency !== "none") && a.flight && typeof a.alt_baro === "number" && a.alt_baro > 12000 && a.gs > 250 && a.lat > 47.8 && a.lat < 49.5 && a.lon > 17 && a.lon < 22.4); } catch (e) { return; }
    this.legendAlert(list, d, now);
    if (!list.length) return;
    // 🎯 kým hrá málo ľudí, zlaté lietadlo vyber blízko niekoho, kto dnes mával s GPS (inak by ho nikto nevidel)
    const few = Number(this.env.GOLD_NEAR_MAX || 20);
    const spots = this.sql.exec("SELECT la, lo FROM idday WHERE day=? AND la IS NOT NULL", d).toArray();
    if (spots.length && spots.length < few) {
      const sp = spots[Math.floor(Math.random() * spots.length)];
      const near = list.filter(x => x.lat != null && x.lon != null && distKm(sp.la, sp.lo, x.lat, x.lon) <= 40);
      if (near.length) list = near;
    }
    const a = list[Math.floor(Math.random() * list.length)];
    this.sql.exec("INSERT INTO golden(day, seq, hex, call, type, t) VALUES(?, ?, ?, ?, ?, ?)", d, n + 1, cleanHex(a.hex), String(a.flight).trim().slice(0, 8), String(a.t || "").slice(0, 6), now);
  }
  row(q, ...p) { return this.sql.exec(q, ...p).toArray()[0] || null; }
  plane(d, hex) {
    const e = {}; let total = 0;
    for (const r of this.sql.exec("SELECT emoji, n FROM waves WHERE day=? AND hex=?", d, hex).toArray()) { e[r.emoji] = r.n; total += r.n; }
    return {total, emoji: e};
  }
  // dnešný spoločný moment: náhodná minúta medzi 9:00 a 19:00 UTC (10–20 h u nás v zime)
  moment(d) {
    let m = this.row("SELECT * FROM moments WHERE day=?", d);
    if (!m) {
      // 👆 kým je málo odberateľov, moment čaká na vzácne lietadlo (pickGolden); záloha večer 17:00–18:00 UTC
      const few = this.momentFew(), base = Date.parse(d + "T09:00:00Z"), start = base + (few ? 480 + Math.floor(Math.random() * 60) : Math.floor(Math.random() * 600)) * 60e3;
      this.sql.exec("INSERT OR IGNORE INTO moments(day, start) VALUES(?, ?)", d, start);
      m = this.row("SELECT * FROM moments WHERE day=?", d);
    }
    return m;
  }
  // 📊 týždenný súhrn: počet mávnutí, nové kartičky, rekord týždňa, súboj krajín
  weekPush(now) {
    const wk = this.week(now), t0 = Date.parse(wk + "T00:00:00Z") - 3600e3;
    const top = new Set(["alt", "spd", "far"].map(cat => this.recordTop(wk, cat, 1)[0]?.id).filter(Boolean));
    const L = this.landDuel(now);
    const land = !L.sk.p || !L.cz.p ? "" : L.sk.avg > L.cz.avg ? " Súboj krajín: vedie Slovensko." : L.sk.avg < L.cz.avg ? " Súboj krajín: vedie Česko." : " Súboj krajín: zatiaľ remíza.";
    let sent = 0;
    for (const s of this.sql.exec("SELECT id FROM subs WHERE COALESCE(wk, 1) = 1 LIMIT 5000").toArray()) {
      const w = (this.row("SELECT COUNT(*) AS c FROM wavelog WHERE id=? AND day>=?", s.id, wk) || {c: 0}).c;
      if (!w) continue;
      const nw = (this.row("SELECT COUNT(*) AS c FROM (SELECT type, MIN(t) AS f FROM catches WHERE id=? AND ok=1 AND type IS NOT NULL AND type<>'' GROUP BY type) WHERE f>=?", s.id, t0) || {c: 0}).c;
      const cards = nw ? " · " + nw + (nw === 1 ? " nová kartička" : nw < 5 ? " nové kartičky" : " nových kartičiek") : "";
      if (this.notify(s.id, "📊 Tvoj týždeň na oblohe", "Tento týždeň: " + w + " 👋" + cards + "." + (top.has(s.id) ? " 🥇 Máš rekord týždňa!" : "") + land, "./", false, now + 3 * 3600e3)) { sent++; this.bump("week_push"); }
    }
    return sent;
  }
  momentFew() {
    const few = Number(this.env.MOMENT_FEW || 20);
    return few > 0 && (this.row("SELECT COUNT(*) AS n FROM subs WHERE moment=1") || {}).n < few;
  }
  momentSend(d, start, title, text) {
    this.sql.exec("UPDATE moments SET sent=1, start=? WHERE day=?", start, d);
    for (const s of this.sql.exec("SELECT id FROM subs WHERE moment=1").toArray())
      this.notify(s.id, title, text, "./#moment", false, start + MOMENT_MS);
  }
  async momentRare(d, now) {
    const m = this.moment(d), h = new Date(now).getUTCHours();
    if (m.sent || h < 6 || now >= m.start - 5 * 60e3 || !this.momentFew()) return;
    let list = [];
    try { const j = await this.adsb("point/48.7/19.5/160"); if (!j) return; list = (j.ac || j.aircraft || []).filter(a => !(a.dbFlags & 13) && a.lat > 47.8 && a.lat < 49.5 && a.lon > 17 && a.lon < 22.4 && typeof a.alt_baro === "number" && a.alt_baro > 1000); } catch (e) { return; }
    const a = list.find(x => { const t = tierOf(x.t); return t === "r" || t === "e" || t === "l"; });
    if (!a) return;
    const nm = TYPES_SRV[String(a.t || "")] || String(a.t || "vzácne lietadlo");
    this.momentSend(d, now, "👆 Pozri hore. Teraz.", "Nad Slovenskom letí " + nm + ". Máš 3 minúty.");
  }
  async adsb(path) {
    const snapshot = await this.snapshot();
    if (snapshot && Date.now() - snapshot.t <= SNAPSHOT_AGE) {
      const separator = path.indexOf("/");
      const [kind, value] = [path.slice(0, separator), path.slice(separator + 1)];
      const ac = kind === "hex" ? [snapshot.m.get(value)].filter(Boolean)
        : [...snapshot.m.values()].filter(a => kind === "point" || cleanCs(a.flight) === value);
      const fresh = ac.filter(a => Date.now() - positionTime(a, snapshot.t) <= SNAPSHOT_AGE);
      if (fresh.length || kind === "point") return {ac: fresh};
    }
    if (path.startsWith("point/")) return null;
    let empty = null;
    for (const i of this.radarOrder()) {
      // zdroj sa práve pýtal na veľkú snímku – počkaj na jeho minimálny odstup (najviac 2 s)
      const wait = (this.radarStatus(i).lastTry || 0) + 1800 - Date.now();
      if (wait > 0 && wait <= 2000) await new Promise(ok => setTimeout(ok, wait));
      const feed = await this.radarFeed(i, path);
      if (feed) {
        const ac = feed.ac.filter(a => Date.now() - positionTime(a, feed.at) <= SNAPSHOT_AGE);
        if (ac.length) return {ac};
        empty = {ac};
      }
    }
    return empty;
  }
  isKid(id) { return !!(this.row("SELECT kid FROM ids WHERE id=?", id) || {}).kid; }
  // ♛ legendárny poplach: epické/legendárne lietadlo nad SR → upozorni ľudí do 80 km (1× za lietadlo a deň)
  legendAlert(list, d, now) {
    for (const a of list) {
      const ty = String(a.t || ""), tr = tierOf(ty);
      if ((tr !== "l" && tr !== "e") || a.lat == null || (a.dbFlags & 12) || /^7[567]00$/.test(a.squawk || "") || (a.emergency && a.emergency !== "none")) continue; // LADD/PIA a núdza: žiadny poplach
      const hx = cleanHex(a.hex), key = "la:" + d + ":" + hx;
      if (this.getMeta(key)) continue; this.setMeta(key, String(now));
      const nm = TYPES_SRV[ty] || ty;
      for (const s of this.sql.exec("SELECT id, lat, lon FROM subs WHERE lat IS NOT NULL AND COALESCE(leg, 1) = 1 LIMIT 20000").toArray()) {
        const km = distKm(s.lat, s.lon, a.lat, a.lon);
        // max. 1 poplach o vzácnom lietadle denne na človeka
        if (km < 80 && this.rate("leg:" + s.id, 1, 86400e3)) this.notify(s.id, (tr === "l" ? "♛ Legendárne" : "⬟ Epické") + " lietadlo pri tebe!", `${nm} je asi ${Math.round(km)} km od teba. Pozri hore a zamávaj!`, "./");
      }
    }
  }
  // ✨ „Nová kartička nad tebou“: každých 10 minút cez deň, typ, ktorý odberateľ ešte nemá, o chvíľu blízko neho.
  // Najviac 2× denne a aspoň 90 minút od seba. Názov typu neprezradíme (v appke je to tajomstvo, kým ho hráč nemá).
  async newTypeAlert(now) {
    const slot = String(Math.floor(now / 600e3));
    if (this.getMeta("ntSlot") === slot) return;
    this.setMeta("ntSlot", slot);
    const h = +new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Bratislava", hour: "2-digit", hourCycle: "h23"}).format(now);
    if (h < 7 || h >= 21) return;
    const subs = this.sql.exec("SELECT id, lat, lon, have, COALESCE(nt, 1) AS nt, COALESCE(hunt, 1) AS hunt FROM subs WHERE lat IS NOT NULL AND (COALESCE(nt, 1) = 1 OR COALESCE(hunt, 1) = 1) LIMIT 5000").toArray();
    if (!subs.length) return;
    const sn = await this.snapshot();
    if (!sn || now - sn.t > 120e3) return;
    const list = [...sn.m.values()].filter(a => a.lat != null && a.alt_baro !== "ground" && !(a.dbFlags & 12) && !String(a.hex || "").startsWith("~")
      && !/^7[567]00$/.test(a.squawk || "") && !(a.emergency && a.emergency !== "none") && now - positionTime(a, sn.t) <= RADAR_PLANE_AGE && normalizeType(a.t));
    if (!list.length) return;
    let hunted = new Set();
    try { hunted = this.huntAlerts(list, subs, now); } catch (e) {}
    for (const s of subs) {
      if (hunted.has(s.id) || s.nt === 0) continue;
      let have = new Set();
      try { have = new Set(JSON.parse(s.have || "[]")); } catch (e) {}
      for (const r of this.sql.exec("SELECT type FROM typeseq WHERE id=?", s.id).toArray()) have.add(r.type);
      let best = null;
      for (const a of list) {
        const ty = normalizeType(a.t);
        if (have.has(ty)) continue;
        const ap = approachMin(a, s.lat, s.lon);
        const soon = ap.t != null && ap.t >= 1 && ap.t <= 12 && ap.d <= 8;
        if (!soon && ap.now > 5) continue;
        const t = soon ? ap.t : 0;
        if (!best || t < best.t) best = {t, ty};
      }
      if (!best || !this.rate("ntg:" + s.id, 1, 5400e3) || !this.rate("nt:" + s.id, 2, 86400e3)) continue;
      const tr = tierOf(best.ty), mins = Math.round(best.t);
      const rare = {r: " A je to vzácna kartička 💎.", e: " A je to epická kartička ⬟.", l: " A je to legendárna kartička ♛!"}[tr] || "";
      this.notify(s.id, "✨ Nová kartička nad tebou" + (mins >= 1 ? " o " + mins + " min" : ""),
        "Letí sem typ, ktorý ešte nemáš." + rare + " Otvor radar a zamávaj!", "./", false, now + (mins + 4) * 60e3);
      this.bump("nt_sent");
    }
  }
  // ✨ shiny = vlastnosť lietadla v daný deň (rovnaká pre všetkých, nedá sa prelosovať)
  async shinyOf(hex, d, tier) { const s = await crypto.subtle.sign("HMAC", await this.secret(), new TextEncoder().encode("sh:" + hex + ":" + d)); return new Uint16Array(s.slice(0, 2))[0] % 1000 < (SHINY_P[tier] || 15); }
  async secret() {
    if (this._sec) return this._sec;
    let raw = await this.ctx.storage.get("hmac");
    if (!raw) { raw = b64u(crypto.getRandomValues(new Uint8Array(32))); await this.ctx.storage.put("hmac", raw); }
    this._salt = raw;
    this._sec = await crypto.subtle.importKey("raw", new TextEncoder().encode(raw), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
    return this._sec;
  }
  async pid(id) { return b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("pid:" + id))).replace(/[^A-Za-z0-9]/g, "").slice(0, 16); }
  // pozvánkový kľúč: bez neho sa nedá stať niečím kamarátom len zo znalosti verejného id
  async fk(pd, day = this.day()) { return b64u(await crypto.subtle.sign("HMAC", await this.secret(), new TextEncoder().encode("fk:" + pd + ":" + day))).replace(/[^A-Za-z0-9]/g, "").slice(0, 10); }
  async fkOk(pd, fk) { for (const back of [0, 1, 2, 3, 4, 5, 6]) if (sameStr(await this.fk(pd, this.day(Date.now() - back * 86400e3)), String(fk || ""))) return true; return false; }
  hideReportedName(name, why, now) {
    this.sql.exec("INSERT OR IGNORE INTO banned(name, t, why, ok) VALUES(?, ?, ?, 0)", name, now, why);
    for (const r of this.sql.exec("SELECT id FROM nicks WHERE lc=? LIMIT 50", name).toArray()) this.sql.exec("INSERT OR REPLACE INTO hidden(id, name, t, appeal) VALUES(?, ?, ?, 0)", r.id, name, now);
    this.sql.exec("UPDATE nicks SET nick='Spotter', lc='spotter' WHERE lc=?", name); this.sql.exec("UPDATE tmembers SET nick='Spotter', lc='spotter' WHERE lc=?", name);
    this.sql.exec("UPDATE mails SET nick='', lc='' WHERE lc=?", name); this.sql.exec("UPDATE teams SET name='Tím ' || code, lc=lower('tím ' || code) WHERE lc=?", name);
    for (const r of this.sql.exec("SELECT rowid AS k, wnick AS v FROM golden").toArray()) if (lc(r.v) === name) this.sql.exec("UPDATE golden SET wnick='Spotter' WHERE rowid=?", r.k);
  }
  async revokedKey(id, token = "") {
    const signed = await crypto.subtle.sign("HMAC", await this.secret(), new TextEncoder().encode("revoked:" + id + (token ? ":" + token : "")));
    return b64u(signed);
  }
  erasePlayerData(id, pd) {
    this._staff = null;
    this.sql.exec("DELETE FROM maildeliv WHERE recipient=?",id);
    // Starú doručenku bez príjemcu nepriraďujeme odhadom. Odstránime len detail tam,
    // kde vieme, že vymazávaný účet bol jedným z príjemcov (súhrn delivered nemeníme).
    this.sql.exec("DELETE FROM maildeliv WHERE recipient IS NULL AND mid IN (SELECT mid FROM maildel WHERE id=?)",id);
    this.sql.exec("DELETE FROM maildel WHERE mid IN (SELECT mid FROM mails WHERE id=?)", id);
    this.sql.exec("DELETE FROM maildeliv WHERE mid IN (SELECT mid FROM mails WHERE id=?)", id);
    this.sql.exec("UPDATE relay_waves SET other='', partner='' WHERE partner=?",id);
    this.sql.exec("DELETE FROM queue WHERE source=?",id);
    this.sql.exec("DELETE FROM msgs WHERE source=?",id);
    this.sql.exec("DELETE FROM rivals WHERE rid=?", id);
    this._day = null;
    this.sql.exec("DELETE FROM gifts WHERE id=?", id);
    this.sql.exec("UPDATE gifts SET used='deleted' WHERE used=?", id);
    this.sql.exec("DELETE FROM duelres WHERE pid=? OR src=?", pd, id);
    this.sql.exec("DELETE FROM friends WHERE a=? OR b=?", pd, pd);
    this.sql.exec("DELETE FROM refs WHERE pid=?", pd);
    this.sql.exec("DELETE FROM refl WHERE pid=?", pd);
    this.sql.exec("DELETE FROM rl WHERE k LIKE ?", "%:" + id);
    this.sql.exec("DELETE FROM meta WHERE k IN (?,?,?,?) OR k LIKE ?", "ov:" + id, "sp:" + id, "fo:" + pd, "fo:" + pd + ":wk", "la:%:" + id);
    for(const entry of this.sql.exec("SELECT k,v FROM meta WHERE k LIKE 'fo:%' AND k NOT LIKE '%:wk'").toArray()){
      let values; try{values=JSON.parse(entry.v)}catch{continue}
      if(Array.isArray(values)&&values.includes(pd))this.setMeta(entry.k,JSON.stringify(values.filter(value=>value!==pd)));
    }
    this.sql.exec("UPDATE golden SET wid=NULL, wnick='Spotter', wk=NULL, wtown='' WHERE wid=?", id);
    for (const table of PLAYER_DATA_TABLES) this.sql.exec(`DELETE FROM ${table} WHERE id=?`, id);
    this.sql.exec("UPDATE teams SET name='Tím ' || code, lc=lower('tím ' || code), owner=NULL WHERE owner=?", id);
    this.sql.exec("DELETE FROM account_codes WHERE id=? OR email_key IN (SELECT email_key FROM player_accounts WHERE id=?)", id, id);
    this.sql.exec("DELETE FROM player_accounts WHERE id=?", id);
    this.sql.exec("DELETE FROM pair_view WHERE id=? OR viewer=?", id, id);
    this.sql.exec("DELETE FROM pair_req WHERE viewer=? OR owner=?", id, id);
    this.sql.exec("DELETE FROM xfer_receipts WHERE id=?", id);
    this.sql.exec("DELETE FROM queue WHERE id=?", id);
    this.sql.exec("DELETE FROM ids WHERE id=?", id);
    this._div=null;this._gameSnap=null;this._wk=null;this._year=null;this._players=null;
    this.cstat?.clear();this.mayorC?.clear();this.seenBy?.delete(id);
  }
  unsubscribePlayer(id) {
    for (const table of ["subs", "msgs", "queue", "reminders", "tracks"]) this.sql.exec(`DELETE FROM ${table} WHERE id=?`, id);
  }
  enableKidMode(id, pd) {
    this.sql.exec("UPDATE ids SET kid=1 WHERE id=?", id);
    this.sql.exec("DELETE FROM friends WHERE a=? OR b=?", pd, pd);
    this.sql.exec("DELETE FROM duelres WHERE pid=? OR src=?", pd, id);
    this.sql.exec("UPDATE golden SET wnick='Spotter', wk=NULL, wtown='' WHERE wid=?", id);
    this.sql.exec("UPDATE mayorhof SET nick='Spotter' WHERE id=?", id);
    this.sql.exec("UPDATE mails SET nick='', lc='', town='', k='XX' WHERE id=?", id);
    this.sql.exec("UPDATE gcand SET nick='Spotter', k='XX', town='' WHERE id=?", id);
    for (const table of ["relay_waves", "nicks", "tmembers"]) this.sql.exec(`DELETE FROM ${table} WHERE id=?`, id);
    this.sql.exec("DELETE FROM rivals WHERE id=? OR rid=?", id, id);
    this.unsubscribePlayer(id);
  }
  async tokE(id, ep) { return b64u(await crypto.subtle.sign("HMAC", await this.secret(), new TextEncoder().encode("id:" + id + (ep ? ":" + ep : "")))).slice(0, 24); }
  async tok(id) { const r = this.row("SELECT ep FROM ids WHERE id=?", id); return this.tokE(id, r ? r.ep || 0 : 0); }
  async tokOld(id) { return b64u(await crypto.subtle.sign("HMAC", await this.secret(), new TextEncoder().encode("id:" + id))).slice(0, 24); }
  // token platí len pre existujúci účet a aktuálnu „epochu“ (po prenose alebo zmazaní prestane platiť)
  async authed(id, tok) {
    if (!id || id.length < 8 || !tok) return false;
    const r = this.row("SELECT ep FROM ids WHERE id=?", id);
    if (r) {
      const expected=await this.tokE(id,r.ep||0);
      const current=this.row("SELECT ep FROM ids WHERE id=?",id);
      return !!current&&(current.ep||0)===(r.ep||0)&&sameStr(expected,tok);
    }
    // platný token, ale účet chýba v tabuľke (starší alebo stratený záznam) – zaregistrovať a pustiť ďalej
    if (!Number(this.getMeta("player_reset_epoch") || 0) && id.length >= 16 && sameStr(await this.tokE(id, 0), tok) && !this.row("SELECT key FROM revoked_devices WHERE key=?", await this.revokedKey(id))) { this.sql.exec("INSERT OR IGNORE INTO ids(id, t, iph, ep) VALUES(?, ?, '', 0)", id, Date.now()); return true; }
    return false;
  }
  bump(k) { try { this.sql.exec("INSERT INTO sig(day, k, n) VALUES(?, ?, 1) ON CONFLICT(day, k) DO UPDATE SET n = n + 1", this.day(), k); } catch (e) {} }
  async iph(ip) { await this.secret(); return b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(this.day() + "|" + this._salt + "|" + ipKey(ip || "?")))).slice(0, 16); }
  // obmedzenie počtu požiadaviek: true = povolené
  rate(key, limit, winMs) {
    const w = Math.floor(Date.now() / winMs);
    if (winMs <= 3600e3) {
      const m = this.mem || (this.mem = new Map()), r = m.get(key);
      if (m.size > 50000) m.clear();
      if (!r || r.w !== w) { m.set(key, {w, n: 1}); return true; }
      if (r.n >= limit) return false; r.n++; return true;
    }
    const r = this.row("SELECT w, n FROM rl WHERE k=?", key);
    if (!r || r.w !== w) { this.sql.exec("INSERT INTO rl(k, w, n) VALUES(?, ?, 1) ON CONFLICT(k) DO UPDATE SET w=excluded.w, n=1", key, w); return true; }
    if (r.n >= limit) return false;
    this.sql.exec("UPDATE rl SET n = n + 1 WHERE k=?", key); return true;
  }
  radarSources() {
    // 3 = verejný prístup k adsb.lol bez kľúča (vlastný limit ~500/deň) – záloha, keď sa kľúč minie
    return [0, ...[this.env.AIRPLANES_LIVE_ENABLED, this.env.ADSB_FI_ENABLED, this.env.ADSB_LOL_PUBLIC_ENABLED]
      .flatMap((enabled, i) => enabled === "1" ? [i + 1] : [])];
  }
  radarLimit(i) {
    const key = i === 0 ? this.env.ADSB_LOL_API_KEY : i === 1 ? this.env.AIRPLANES_LIVE_API_KEY : null;
    const configured = Number(this.env[["ADSB_LOL_DAILY_LIMIT", "AIRPLANES_LIVE_DAILY_LIMIT", "ADSB_FI_DAILY_LIMIT", "ADSB_LOL_PUBLIC_DAILY_LIMIT"][i]]);
    // airplanes.live a adsb.fi dovoľujú 1 dotaz za sekundu – predvolene ~1 dotaz za 4 s počas celého dňa
    return Number.isSafeInteger(configured) && configured > 0 ? configured : i === 0 ? (key ? 950 : 480) : i === 3 ? 450 : 20000;
  }
  radarStatus(i) {
    const utc = new Date(Date.now()).toISOString(), day = utc.slice(0, 10), hour = utc.slice(0, 13);
    const month = day.slice(0, 7);
    const week = new Date(Date.parse(day) - ((new Date(day).getUTCDay() + 6) % 7) * RADAR_DAY).toISOString().slice(0, 10);
    const previous = JSON.parse(this.getMeta("radar:" + i) || "{}");
    return {...previous, day, month, week, hour,
      count: previous.day === day ? previous.count || 0 : 0,
      monthCount: previous.month === month ? previous.monthCount || 0 : 0,
      weekCount: previous.week === week ? previous.weekCount || 0 : 0,
      hourCount: previous.hour === hour ? previous.hourCount || 0 : 0,
      dayBytes: previous.day === day ? previous.dayBytes || 0 : 0,
      monthBytes: previous.month === month ? previous.monthBytes || 0 : 0};
  }
  radarBudget(i) {
    const daily = this.radarLimit(i);
    if (i !== 0) return {daily, weekly: Infinity, monthly: Infinity};
    const keyed = !!this.env.ADSB_LOL_API_KEY;
    return {daily, weekly: Number(this.env.ADSB_LOL_WEEKLY_LIMIT) || (keyed ? Math.min(daily * 7, 4750) : daily * 7),
      monthly: Number(this.env.ADSB_LOL_MONTHLY_LIMIT) || (keyed ? 28500 : 14400)};
  }
  // poradie zdrojov: najprv ten s najväčšou zostávajúcou časťou denného rozpočtu, pri zhode ten dlhšie nepoužitý
  radarOrder() {
    const now = Date.now();
    return this.radarSources().map(i => {
      const st = this.radarStatus(i), b = this.radarBudget(i);
      const left = now < (st.until || 0) ? -1 : Math.max(0, 1 - st.count / Math.max(1, b.daily));
      return {i, left, last: st.lastTry || 0};
    }).sort((x, y) => y.left - x.left > .02 || y.left - x.left < -.02 ? y.left - x.left : x.last - y.last || x.i - y.i).map(x => x.i);
  }
  // zdroj, ktorý server odmieta (401/403), sa do rozpočtu nepočíta – inak by sa jediný funkčný zdroj vyčerpal za pár hodín
  radarWorking() {
    // aj zdroj, ktorý poskytovateľ zastavil na dlhšie (429 do polnoci), sa do rozpočtu nepočíta
    const now = Date.now(), all = this.radarSources(), ok = all.filter(i => { const st = this.radarStatus(i); return ![401, 403].includes(st.status) && !((st.until || 0) > now + 10 * 60e3); });
    return ok.length ? ok : all;
  }
  radarLiveAge() { return Math.min(110e3, Math.max(RADAR_LIVE_AGE, this.radarInterval() + 20e3)); }
  radarInterval() {
    const now = Date.now();
    let left = 0, keyedOnly = false;
    const sources = this.radarWorking();
    for (const i of sources) {
      const st = this.radarStatus(i), b = this.radarBudget(i);
      left += Math.max(0, Math.min(Math.floor(b.daily * .9) - st.count, Math.floor(b.weekly * .9) - st.weekCount, Math.floor(b.monthly * .9) - st.monthCount));
    }
    if (sources.length === 1 && sources[0] === 0 && this.env.ADSB_LOL_API_KEY) keyedOnly = true;
    // Rozpočet do konca dňa rozlož na polovicu zostávajúceho času (appka nebeží nonstop).
    const dayLeft = Date.parse(new Date(now).toISOString().slice(0, 10)) + RADAR_DAY - now;
    let ms = left ? dayLeft * .5 / left : RADAR_SAVING_INTERVAL;
    if (keyedOnly) {
      const s = this.radarStatus(0), b = this.radarBudget(0);
      const daysLeft = Math.max(1, Math.ceil((Date.parse(s.week) + 7 * RADAR_DAY - now) / RADAR_DAY));
      if ((b.weekly - s.weekCount) / daysLeft < b.daily * .6 || s.monthCount >= b.monthly * .8) ms = Math.max(ms, RADAR_SAVING_INTERVAL);
      ms = Math.max(ms, RADAR_HOUR / 225); // hodinový strop kľúča adsb.lol
    }
    // Pri malom zostatku sa interval natiahne až na 90 s (appka polohu medzitým dopočíta), aby radar vydržal celý deň.
    return Math.round(Math.min(left ? RADAR_STRETCH_INTERVAL : RADAR_SAVING_INTERVAL, Math.max(RADAR_ACTIVE_INTERVAL, ms)));
  }
  async radarFeed(i, path, verification = false) {
    if (path === RADAR_REGION) return this.requestRadarFeed(i, path, verification);
    const cache = this._radarLookups || (this._radarLookups = new Map());
    const key = i + ":" + path, now = Date.now(), existing = cache.get(key);
    if (existing && now >= existing.at && now - existing.at < 12000)
      return existing.pending;
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    const pending = this.requestRadarFeed(i, path, verification).then(feed => {
      if (!feed && cache.get(key)?.pending === pending) cache.delete(key);
      return feed;
    });
    cache.set(key, {at: now, pending});
    return pending;
  }
  async requestRadarFeed(i, path, verification) {
    const now = Date.now(), key = "radar:" + i;
    const token = i === 0 ? this.env.ADSB_LOL_API_KEY : i === 1 ? this.env.AIRPLANES_LIVE_API_KEY : null;
    const authorized = !!token, limited = i === 0 && authorized;
    const stored = this.radarStatus(i);
    const status = stored.authorized === authorized ? stored : {...stored, authorized, until: 0, failures: 0};
    const budget = this.radarBudget(i);
    // Časť rozpočtu je vyhradená len na overenie úlovkov mimo spoločnej snímky.
    const share = limited ? (verification ? 1 : path === RADAR_REGION ? .9 : .8) : path === RADAR_REGION ? 1 : .8;
    // v226: výpadok veľkej snímky (časový limit, chyba 5xx) neblokuje malý záložný výrez; limit (429) a odmietnutie áno
    const blocked = now < (status.until || 0) && (path === RADAR_REGION || [401, 403, 429].includes(status.status));
    if (blocked || status.count >= Math.floor(budget.daily * share)
      || status.monthCount >= Math.floor(budget.monthly * share) || status.weekCount >= Math.floor(budget.weekly * share)
      || (limited && (status.hourCount >= (verification ? 260 : 235) || status.dayBytes >= 900e6 || status.monthBytes >= 3600e6))
      || now < (status.lastTry || 0) + (limited ? 1700 : 1100)) return null;
    this.setMeta(key, JSON.stringify({...status, count: status.count + 1, monthCount: status.monthCount + 1,
      weekCount: status.weekCount + 1, hourCount: status.hourCount + 1, lastTry: now}));
    const fi = path.startsWith("point/") ? "lat/" + path.split("/")[1] + "/lon/" + path.split("/")[2] + "/dist/" + path.split("/")[3] : path;
    try {
      const feed = await liveFeed(ADSB_ORIGINS[i] + (i === 2 ? fi : path), 3500, token);
      const latest = this.radarStatus(i);
      this.setMeta(key, JSON.stringify({...latest, dayBytes: latest.dayBytes + feed.bytes, monthBytes: latest.monthBytes + feed.bytes,
        lastSuccess: Date.now(), failures: 0, until: 0, status: 200}));
      return feed;
    } catch (e) {
      const latest = this.radarStatus(i), failures = (latest.failures || 0) + 1;
      // odmietnutý prístup (401/403): prvýkrát skús znova o hodinu, opakovane už len raz denne
      const delay = e.status === 401 || e.status === 403 ? (latest.status === e.status ? RADAR_DAY : RADAR_HOUR)
        : e.status === 429 ? retryDelay(e.retry, Date.now())
        : Math.min(120e3, 5e3 * 2 ** Math.min(failures - 1, 5));
      this.setMeta(key, JSON.stringify({...latest, failures, until: Date.now() + delay, status: e.status || 502}));
      return null;
    }
  }
  lastRadarSnapshot() {
    if (this._radarSnap !== undefined) return this._radarSnap;
    const saved = JSON.parse(this.getMeta("radar_snapshot") || "null");
    return this._radarSnap = saved ? {...saved, m: new Map(saved.ac.map(a => [cleanHex(a.hex), a]))} : null;
  }
  /* ============ 📊 štatistiky pre správcu (len súhrny, žiadne ID ani prezývky) ============ */
  shiftDay(day, n) { return new Date(Date.parse(day + "T00:00:00Z") + n * 86400e3).toISOString().slice(0, 10); }
  dayStart(day) {
    const g = Date.parse(day + "T00:00:00Z");
    const h = Number(new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Bratislava", hour: "2-digit", hourCycle: "h23"}).format(new Date(g)));
    return g - h * 3600e3;
  }
  // jeden deň zo surových tabuliek; čo už bolo zmazané, ostane null
  dayRow(day, now = Date.now()) {
    const c = (q, ...p) => (this.row(q, ...p) || {c: 0}).c || 0;
    const s0 = this.dayStart(day), s1 = this.dayStart(this.shiftDay(day, 1)), p0 = this.dayStart(this.shiftDay(day, -1));
    const keep = days => now - s0 <= days * 86400e3;
    const row = {day};
    row.active = keep(34) ? c("SELECT COUNT(*) AS c FROM seen WHERE day=?", day) : null;
    row.newPlayers = c("SELECT COUNT(*) AS c FROM ids WHERE t >= ? AND t < ?", s0, s1);
    row.returning = row.active == null ? null : Math.max(0, row.active - c("SELECT COUNT(*) AS c FROM ids i JOIN seen s ON s.id=i.id AND s.day=? WHERE i.t >= ? AND i.t < ?", day, s0, s1));
    row.waves = (this.row("SELECT n FROM totals WHERE day=?", day) || {n: 0}).n || 0;
    row.wavers = keep(7) ? c("SELECT COUNT(DISTINCT id) AS c FROM wavelog WHERE day=?", day) : null;
    const born = c("SELECT COUNT(*) AS c FROM ids WHERE t >= ? AND t < ?", p0, s0);
    row.d1Cohort = born;
    row.d1Back = s1 <= now && keep(34) ? c("SELECT COUNT(*) AS c FROM ids i JOIN seen s ON s.id=i.id AND s.day=? WHERE i.t >= ? AND i.t < ?", day, p0, s0) : null;
    if (keep(6)) {
      const w = this.row("SELECT COUNT(*) AS n, SUM(ok) AS ok, COUNT(DISTINCT id) AS ids FROM wavewhy WHERE t >= ? AND t < ?", s0, s1) || {};
      row.waveChecks = w.n || 0; row.waveVerified = w.ok || 0;
    } else { row.waveChecks = null; row.waveVerified = null; }
    row.newPlanes = c("SELECT COUNT(*) AS c FROM catches WHERE t >= ? AND t < ?", s0, s1);
    row.newCards = c("SELECT COUNT(*) AS c FROM typeseq WHERE t >= ? AND t < ?", s0, s1);
    row.collectors = c("SELECT COUNT(DISTINCT id) AS c FROM catches WHERE t >= ? AND t < ?", s0, s1);
    row.pushNew = c("SELECT COUNT(*) AS c FROM subs WHERE t >= ? AND t < ?", s0, s1);
    row.moment = c("SELECT COUNT(*) AS c FROM momentby WHERE day=?", day);
    row.mails = c("SELECT COUNT(*) AS c FROM mails WHERE day=?", day);
    row.golden = c("SELECT COUNT(*) AS c FROM golden WHERE day=? AND state=1", day);
    row.duels = c("SELECT COUNT(*) AS c FROM duelres WHERE t >= ? AND t < ?", s0, s1);
    row.errors = c("SELECT SUM(n) AS c FROM errs WHERE day=?", day);
    for (const r of this.sql.exec("SELECT step, n FROM funnel WHERE day=?", day).toArray()) row["ev_" + r.step.replace(":", "_")] = r.n;
    for (const r of this.sql.exec("SELECT k, n FROM sig WHERE day=?", day).toArray()) row["sig_" + r.k.replace(/[^a-z0-9_]/gi, "_")] = r.n;
    return row;
  }
  // v173: živý prehľad pre /admin – len súhrny a posledné mávnutia bez ID, prezývok a polôh (kraj áno)
  liveReport(now = Date.now()) {
    const c = (q, ...p) => (this.row(q, ...p) || {c: 0}).c || 0;
    const today = this.day(now), s0 = this.dayStart(today);
    let n5 = 0, n15 = 0, n60 = 0;
    for (const v of (this.seenBy || new Map()).values()) { const a = now - v.t; if (a <= 300e3) n5++; if (a <= 900e3) n15++; if (a <= 3600e3) n60++; }
    const dr = this.dayRow(today, now);
    const lastNew = (this.row("SELECT MAX(t) AS t FROM ids") || {}).t || null;
    const since = Math.floor(now / 600e3) * 600e3 - 17 * 600e3, buckets = Array.from({length: 18}, (_, i) => ({t: since + i * 600e3, waves: 0}));
    for (const r of this.sql.exec("SELECT t FROM wavelog WHERE t >= ?", since).toArray()) { const i = Math.floor((r.t - since) / 600e3); if (buckets[i]) buckets[i].waves++; }
    const feed = this.sql.exec("SELECT w.t AS t, w.type AS type, w.ok AS ok, w.why AS why, (SELECT k FROM idday WHERE day=? AND id=w.id) AS k FROM wavewhy w WHERE w.t >= ? ORDER BY w.t DESC LIMIT 20", today, s0)
      .toArray().map(r => ({t: r.t, type: r.type || "", tier: r.type ? tierOf(r.type) : "", ok: r.ok ? 1 : 0, why: r.ok ? "" : String(r.why || ""), k: r.k && r.k !== "XX" ? r.k : ""}));
    const sn = this.lastRadarSnapshot();
    return {generated: new Date(now).toISOString(), now: {n5, n15, n60},
      today: {active: dr.active, newPlayers: dr.newPlayers, waves: dr.waves, wavers: dr.wavers, checks: dr.waveChecks, verified: dr.waveVerified, newCards: dr.newCards, pushNew: dr.pushNew, errors: dr.errors},
      lastNew, users: c("SELECT COUNT(*) AS c FROM ids"), buckets, feed,
      radar: {ageSec: sn ? Math.max(0, Math.floor((now - sn.t) / 1000)) : null, provider: sn?.provider || null, planes: sn?.m?.size ?? null}};
  }
  // raz za hodinu: včerajšok a chýbajúce dni (max 35) do archívu, archív 400 dní
  archiveDays(now = Date.now()) {
    const today = this.day(now);
    if (this.getMeta("dailyArch") === today) return;
    for (let i = 1; i <= 35; i++) {
      const day = this.shiftDay(today, -i);
      if (i > 1 && this.row("SELECT 1 AS x FROM daily WHERE day=?", day)) continue;
      this.sql.exec("INSERT INTO daily(day, v) VALUES(?, ?) ON CONFLICT(day) DO UPDATE SET v=excluded.v", day, JSON.stringify(this.dayRow(day, now)));
    }
    this.sql.exec("DELETE FROM daily WHERE day < ?", this.shiftDay(today, -400));
    this.setMeta("dailyArch", today);
  }
  adminReport(now = Date.now(), range = 30) {
    const c = (q, ...p) => (this.row(q, ...p) || {c: 0}).c || 0;
    const all = (q, ...p) => this.sql.exec(q, ...p).toArray();
    const today = this.day(now), dayAgo = n => this.shiftDay(today, -n), msAgo = n => now - n * 86400e3;
    // denný prehľad: posledných 7 dní naživo, staršie z archívu
    const days = [];
    for (let i = 0; i < range; i++) {
      const day = dayAgo(i);
      let row = i < 7 ? this.dayRow(day, now) : null;
      if (!row) {
        const saved = this.row("SELECT v FROM daily WHERE day=?", day);
        row = saved ? JSON.parse(saved.v) : i < 35 ? this.dayRow(day, now)
          : {day, waves: (this.row("SELECT n FROM totals WHERE day=?", day) || {n: 0}).n || 0, newPlayers: c("SELECT COUNT(*) AS c FROM ids WHERE t >= ? AND t < ?", this.dayStart(day), this.dayStart(this.shiftDay(day, 1)))};
      }
      days.push(row);
    }
    const sum = (k, n) => days.slice(0, n).reduce((a, r) => a + (Number(r[k]) || 0), 0);
    const users = c("SELECT COUNT(*) AS c FROM ids");
    const wau = c("SELECT COUNT(DISTINCT id) AS c FROM seen WHERE day >= ?", dayAgo(6));
    const mau = c("SELECT COUNT(DISTINCT id) AS c FROM seen WHERE day >= ?", dayAgo(29));
    const dau = days[0].active || 0;
    const wav7 = c("SELECT COUNT(DISTINCT id) AS c FROM wavelog WHERE day >= ?", dayAgo(6));
    const chk = this.row("SELECT COUNT(*) AS n, SUM(ok) AS ok FROM wavewhy WHERE t >= ? AND t <= ?", msAgo(7), now) || {};
    const activeWavers7 = c("SELECT COUNT(DISTINCT w.id) AS c FROM wavelog w WHERE w.day >= ? AND EXISTS (SELECT 1 FROM seen s WHERE s.id=w.id AND s.day >= ?)", dayAgo(6), dayAgo(6));
    const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null;
    const kpi = {
      users, newToday: days[0].newPlayers, new7: sum("newPlayers", 7), new30: c("SELECT COUNT(*) AS c FROM ids WHERE t >= ?", msAgo(30)),
      dau, wau, mau, stickiness: pct(dau, mau),
      wavesToday: days[0].waves, waves7: sum("waves", 7), wavesAll: c("SELECT SUM(n) AS c FROM totals"),
      wavers7: wav7, wavesPerWaver7: wav7 ? Math.round(c("SELECT COUNT(*) AS c FROM wavelog WHERE day >= ?", dayAgo(6)) / wav7 * 10) / 10 : null,
      activeWavers7, activeToWaver7: pct(activeWavers7, wau), verified7: pct(chk.ok || 0, chk.n || 0),
      collectors: c("SELECT COUNT(DISTINCT id) AS c FROM catches"), cardOwners: c("SELECT COUNT(DISTINCT id) AS c FROM typeseq"),
      pushSubs: c("SELECT COUNT(*) AS c FROM subs"), pushMoment: c("SELECT COUNT(*) AS c FROM subs WHERE moment=1"),
      emailAccounts: c("SELECT COUNT(*) AS c FROM player_accounts"), nicknames: c("SELECT COUNT(*) AS c FROM nicks"),
      teams: c("SELECT COUNT(*) AS c FROM teams"), teamMembers: c("SELECT COUNT(*) AS c FROM tmembers"),
      friendPairs: Math.round(c("SELECT COUNT(*) AS c FROM friends") / 2), tracks: c("SELECT COUNT(*) AS c FROM tracks"),
      referrals: c("SELECT SUM(n) AS c FROM refs"), giftsMade: c("SELECT COUNT(*) AS c FROM gifts"), giftsUsed: c("SELECT COUNT(*) AS c FROM gifts WHERE used IS NOT NULL AND used <> ''"),
      streak7plus: c("SELECT COUNT(*) AS c FROM streaks WHERE n >= 7 AND day >= ?", dayAgo(1))
    };
    // Súhrn tvoríme z existujúcich herných záznamov, bez nového sledovania.
    // wavewhy má 7-dňovú životnosť; do menovateľa iba úplne pozorované prvé 24 h.
    const maturedFrom = msAgo(7), maturedThrough = msAgo(1);
    const activation = this.row(`SELECT COUNT(*) AS eligible, COUNT(v.id) AS completed
      FROM ids i LEFT JOIN (
        SELECT DISTINCT w.id FROM wavewhy w JOIN ids b ON b.id=w.id
        WHERE w.t >= ? AND w.t <= ? AND w.ok=1 AND w.t >= b.t AND w.t < b.t + 86400000
      ) v ON v.id=i.id WHERE i.t >= ? AND i.t <= ?`, maturedFrom, now, maturedFrom, maturedThrough);
    const metric = (completed, eligible) => ({completed, eligible, percent: pct(completed, eligible)});
    const metrics = {activation24: metric(activation.completed, activation.eligible)};
    // Každé okno má vlastný menovateľ: len hráči s celým oknom pozorovania.
    // Kalendárne dni sú v Bratislave vrátane prechodov na letný/zimný čas.
    const windows = [["d1", 1, 1], ["d2_7", 2, 7], ["d8_14", 8, 14], ["d15_30", 15, 30]];
    const historyFrom = dayAgo(34);
    const cohorts = [];
    for (let w = 0; w < 5; w++) {
      const first = dayAgo(w * 7 + 6), last = dayAgo(w * 7);
      const keys = Array.from({length: 7}, (_, i) => this.shiftDay(first, i));
      const row = {week: first + " – " + last, size: 0};
      const columns = windows.map(([k,a,b]) => {
        const eligible = `date(b.day,'+${a} day') >= ? AND date(b.day,'+${b} day') < ?`;
        const seen = `EXISTS (SELECT 1 FROM seen s WHERE s.id=i.id AND s.day BETWEEN date(b.day,'+${a} day') AND date(b.day,'+${b} day'))`;
        return `COUNT(CASE WHEN ${eligible} THEN 1 END) AS ${k}_n, COUNT(CASE WHEN ${eligible} AND ${seen} THEN 1 END) AS ${k}_back`;
      }).join(", ");
      const result = this.row(`WITH boundaries(day,lo,hi) AS (VALUES ${keys.map(() => "(?,?,?)").join(",")})
        SELECT COUNT(*) AS size, ${columns} FROM boundaries b JOIN ids i ON i.t>=b.lo AND i.t<b.hi`,
        ...keys.flatMap(d => [d, this.dayStart(d), this.dayStart(this.shiftDay(d, 1))]),
        ...windows.flatMap(() => [historyFrom,today,historyFrom,today]));
      row.size = result.size;
      for (const [k] of windows) {
        row[k + "Eligible"] = result[k + "_n"];
        row[k + "Returned"] = result[k + "_back"];
        row[k] = pct(row[k + "Returned"], row[k + "Eligible"]);
      }
      cohorts.push(row);
    }
    const lastD1 = Array.from({length: 7}, (_, i) => days[i + 1] || this.dayRow(dayAgo(i + 1), now));
    metrics.returnNextDay = metric(lastD1.reduce((n,r) => n + (r.d1Back ?? 0), 0), lastD1.reduce((n,r) => n + (r.d1Back == null ? 0 : r.d1Cohort), 0));
    const bucket = (rows, edges) => edges.map(([label, lo, hi]) => ({label, players: rows.filter(r => r.n >= lo && r.n <= hi).length}));
    const activeDays = all("SELECT id, COUNT(*) AS n FROM seen WHERE day >= ? GROUP BY id", dayAgo(29));
    const wavesPer = all("SELECT id, COUNT(*) AS n FROM wavelog WHERE day >= ? GROUP BY id", dayAgo(6));
    const planesPer = all("SELECT id, COUNT(*) AS n FROM catches GROUP BY id");
    const cardsPer = all("SELECT id, COUNT(*) AS n FROM typeseq GROUP BY id");
    const segments = {
      activeDays30: bucket(activeDays, [["1 deň", 1, 1], ["2–3 dni", 2, 3], ["4–7 dní", 4, 7], ["8–14 dní", 8, 14], ["15+ dní", 15, 1e9]]),
      waves7: bucket(wavesPer, [["1 mávnutie", 1, 1], ["2–3", 2, 3], ["4–10", 4, 10], ["11–30", 11, 30], ["31+", 31, 1e9]]),
      planesAll: bucket(planesPer, [["1 lietadlo", 1, 1], ["2–4", 2, 4], ["5–19", 5, 19], ["20–49", 20, 49], ["50+", 50, 1e9]]),
      cardsAll: bucket(cardsPer, [["1 kartička", 1, 1], ["2–4", 2, 4], ["5–9", 5, 9], ["10–24", 10, 24], ["25+", 25, 1e9]])
    };
    // kedy hráči mávajú (hodina a deň v týždni, Bratislava)
    const hourF = new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Bratislava", hour: "2-digit", hourCycle: "h23", weekday: "short"});
    const hours = Array.from({length: 24}, (_, h) => ({hour: h, waves: 0})), WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekdays = WD.map((d, i) => ({day: ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"][i], waves: 0}));
    for (const r of all("SELECT t FROM wavelog WHERE day >= ?", dayAgo(6))) {
      const parts = hourF.formatToParts(new Date(r.t)), h = Number(parts.find(x => x.type === "hour")?.value), wd = WD.indexOf(parts.find(x => x.type === "weekday")?.value);
      if (hours[h]) hours[h].waves++; if (weekdays[wd]) weekdays[wd].waves++;
    }
    const regions = all("SELECT k, COUNT(DISTINCT id) AS players, SUM(n) AS waves FROM idday WHERE day >= ? GROUP BY k ORDER BY waves DESC", dayAgo(6));
    const towns = all("SELECT town, SUM(n) AS waves FROM towns WHERE day >= ? GROUP BY town ORDER BY waves DESC LIMIT 20", dayAgo(6));
    const types = all("SELECT type, COUNT(*) AS players FROM typeseq WHERE t >= ? GROUP BY type ORDER BY players DESC LIMIT 20", msAgo(30));
    const planes = all("SELECT w.hex, p.call, p.type, p.dest, COUNT(*) AS waves FROM wavelog w LEFT JOIN planes p ON p.day=w.day AND p.hex=w.hex WHERE w.day >= ? GROUP BY w.hex ORDER BY waves DESC LIMIT 15", dayAgo(6));
    const reasons = all("SELECT CASE WHEN ok=1 THEN 'overené' ELSE COALESCE(NULLIF(why,''),'neznáme') END AS why, COUNT(*) AS n FROM wavewhy WHERE t >= ? GROUP BY 1 ORDER BY n DESC", msAgo(7));
    // Výškové varianty patria do jedného dôvodu. Surový detail zostáva v CSV.
    const reasonCounts = new Map();
    for (const {why,n} of reasons) {
      const category = why.startsWith("nízko nad obzorom") ? "Nízko nad obzorom" : why;
      reasonCounts.set(category, (reasonCounts.get(category) || 0) + n);
    }
    const reasonGroups = [...reasonCounts].map(([why,n]) => ({why,n})).sort((a,b) => b.n-a.n);
    const emoji = all("SELECT emoji, SUM(n) AS n FROM waves WHERE day >= ? GROUP BY emoji ORDER BY n DESC", dayAgo(6));
    // používanie funkcií, platformy, verzie (anonymné denné súčty za 7 dní)
    const ev = {};
    for (const r of all("SELECT step, SUM(n) AS n FROM funnel WHERE day >= ? GROUP BY step", dayAgo(6))) ev[r.step] = r.n;
    const pick = prefix => Object.entries(ev).filter(([k]) => k.startsWith(prefix)).map(([k, n]) => ({key: k.slice(prefix.length), n})).sort((a, b) => b.n - a.n);
    const FN = ["open", "onboard", "gps_ok", "gps_deny", "manual", "wave1", "catch1", "catch5", "day2", "day7", "install", "push_ok", "share", "ref_join", "verified", "demo", "tt_open", "tt_wave", "ttcz_open", "ttcz_wave", "z_open", "z_wave"];
    const funnel = FN.map(step => ({step, n: ev[step] || 0}));
    const usage = pick("u:"), platforms = [...pick("p:"), ...pick("m:")], versions = pick("v:");
    // Sedem bratislavských kalendárnych dní vrátane dneška; jednotka je deň zariadenia, nie unikátny hráč.
    const jc = k => ev["u:journal_" + k] || 0;
    const journalPair = (metric, completed, eligible) => ({
      metric, completed, eligible,
      // Pri neúplnej telemetrii môže chýbať predchádzajúca udalosť; nezobrazuj falošných > 100 %.
      percent: completed <= eligible ? pct(completed, eligible) : null,
    });
    const journal = [
      journalPair("firstEmpty", jc("first_empty"), jc("first_empty") + jc("first_filled")),
      journalPair("entryFromList", jc("list_entry"), jc("history_seen")),
      journalPair("passFromShortcut", jc("pass_open"), jc("pass_seen")),
      {metric: "previewReady", completed: jc("preview_ready"), eligible: null, percent: null},
      {metric: "mapFailed", completed: jc("map_failed"), eligible: null, percent: null},
    ];
    // Hangár sa na rozdiel od všeobecného 7-dňového prehľadu skladá z vybraného denného rozsahu.
    const hangarKeys = HANGAR_USE_STEPS.map(k => "ev_u_" + k);
    const hangarObserved = days.filter(row => hangarKeys.some(key => row[key] > 0));
    const hangarWindow = {start: dayAgo(range - 1), end: today, days: range, firstObserved: hangarObserved.at(-1)?.day ?? null};
    const hc = k => sum("ev_u_hangar_" + k, range);
    const hangarUsage = [
      journalPair("firstEmpty", hc("first_empty"), hc("first_empty") + hc("first_owned")),
      journalPair("albumDetail", hc("album_detail"), hc("album_seen")),
      journalPair("featureDetail", hc("feature_detail"), hc("feature_seen")),
      journalPair("vaultOpening", hc("vault_open"), hc("vault_entry_seen")),
      journalPair("vaultDetail", hc("vault_detail"), hc("vault_cards_seen")),
      journalPair("premiumReveal", hc("reveal_art"), hc("reveal_offer")),
      journalPair("pinSaved", hc("pin_saved"), hc("pin_seen")),
    ];
    const collectorKeys = COLLECTOR_USE_STEPS.map(k => "ev_u_" + k);
    const collectorObserved = days.filter(row => collectorKeys.some(key => row[key] > 0));
    const collectorWindow = {start: dayAgo(range - 1), end: today, days: range, firstObserved: collectorObserved.at(-1)?.day ?? null};
    const cl = k => sum("ev_u_collector_" + k, range);
    const collectorUsage = [
      journalPair("sameDayReveal", cl("revealed"), cl("obtained")),
      {metric: "delayedReveal", completed: cl("delayed_open"), eligible: null, percent: null},
      journalPair("huntChosen", cl("hunt_chosen"), cl("hunt_seen")),
      journalPair("formCompleted", cl("form_completed"), cl("form_seen")),
    ];
    const rc = k => ev["u:radar_" + k] || 0;
    const radarFirst = RADAR_VIEW_CODES.reduce((n, k) => n + rc("first_" + k), 0);
    const radarUsage = [
      ...RADAR_VIEW_CODES.map(k => journalPair("first_" + k, rc("first_" + k), radarFirst)),
      journalPair("attempt_after_opportunity", rc("attempt_after_opportunity"), rc("opportunity")),
      {metric: "attempt", completed: rc("attempt"), eligible: null, percent: null},
      ...RADAR_RESULT_CODES.map(k => journalPair("result_" + k, rc("result_" + k), rc("attempt"))),
    ];
    const sig = all("SELECT k, SUM(n) AS n FROM sig WHERE day >= ? GROUP BY k ORDER BY n DESC", dayAgo(13));
    const errors = all("SELECT msg, SUM(n) AS n FROM errs GROUP BY msg ORDER BY n DESC LIMIT 20");
    const sn = this.lastRadarSnapshot();
    const radar = {ageSec: sn ? Math.max(0, Math.floor((now - sn.t) / 1000)) : null, provider: sn?.provider || null, intervalSec: Math.round(this.radarInterval() / 1000),
      sources: this.radarSources().map(i => { const st = this.radarStatus(i); return {name: ADSB_NAMES[i], today: st.count, limit: this.radarLimit(i), status: st.status || null}; })};
    // 🧭 Obraz hry: pár otázok s odpoveďou, porovnaním s predchádzajúcimi 7 dňami a hodnotením.
    // Všetko sú súčty bez ID hráčov; zdrojom sú existujúce tabuľky.
    const langs = pick("l:");
    const SPEED = ["1", "2", "4", "8", "9"], speedOf = p => SPEED.map(key => ({key, n: (pick(p).find(r => r.key === key) || {}).n || 0}));
    const speed = speedOf("s:"), radarSpeed = speedOf("r:");
    const wk = (a, b) => [dayAgo(b), dayAgo(a)];
    const [p0, p1] = wk(7, 13);
    const span = (q, from, to, ...x) => c(q, from, to, ...x);
    const activePrev = span("SELECT COUNT(DISTINCT id) AS c FROM seen WHERE day BETWEEN ? AND ?", p0, p1);
    const newPrev = c("SELECT COUNT(*) AS c FROM ids WHERE t >= ? AND t < ?", this.dayStart(p0), this.dayStart(dayAgo(6)));
    const newNow = c("SELECT COUNT(*) AS c FROM ids WHERE t >= ?", this.dayStart(dayAgo(6)));
    const wavesNow = c("SELECT COUNT(*) AS c FROM wavelog WHERE day >= ?", dayAgo(6));
    const wavesPrev = span("SELECT COUNT(*) AS c FROM wavelog WHERE day BETWEEN ? AND ?", p0, p1);
    const wav7Prev = span("SELECT COUNT(DISTINCT id) AS c FROM wavelog WHERE day BETWEEN ? AND ?", p0, p1);
    const core = (a, b) => c("SELECT COUNT(*) AS c FROM (SELECT id FROM seen WHERE day BETWEEN ? AND ? GROUP BY id HAVING COUNT(*) >= 4)", a, b);
    const coreNow = core(dayAgo(6), today), corePrev = core(p0, p1);
    const cardsNow = c("SELECT COUNT(*) AS c FROM typeseq WHERE t >= ?", this.dayStart(dayAgo(6)));
    const cardsPrev = c("SELECT COUNT(*) AS c FROM typeseq WHERE t >= ? AND t < ?", this.dayStart(p0), this.dayStart(dayAgo(6)));
    const evp = {};
    for (const r of all("SELECT step, SUM(n) AS n FROM funnel WHERE day BETWEEN ? AND ? GROUP BY step", p0, p1)) evp[r.step] = r.n;
    const socialKeys = ["share", "ref_join", "u:share", "u:gift", "u:tripshare"];
    const socialNow = socialKeys.reduce((n, k) => n + (ev[k] || 0), 0), socialPrev = socialKeys.reduce((n, k) => n + (evp[k] || 0), 0);
    const czK = new Set(KRAJE.slice(8, 22));
    const czPlayers = c("SELECT COUNT(DISTINCT id) AS c FROM idday WHERE day >= ? AND k IN (" + [...czK].map(() => "?").join(",") + ")", dayAgo(6), ...czK);
    const czWaves = regions.filter(r => czK.has(r.k)).reduce((n, r) => n + (r.waves || 0), 0);
    const langN = k => (langs.find(r => r.key === k) || {}).n || 0, csDays = langN("cs"), langDays = csDays + langN("sk");
    const pf = k => (platforms.find(r => r.key === k) || {}).n || 0, pwaDays = pf("pwa"), launchDays = pwaDays + pf("web");
    const sigSum = (k, a, b) => c("SELECT SUM(n) AS c FROM sig WHERE k=? AND day BETWEEN ? AND ?", k, a, b);
    const snapNow = sigSum("snap_fail", dayAgo(6), today), snapPrev = sigSum("snap_fail", p0, p1);
    const errNow = c("SELECT SUM(n) AS c FROM errs WHERE day >= ?", dayAgo(6)), errPrev = c("SELECT SUM(n) AS c FROM errs WHERE day BETWEEN ? AND ?", p0, p1);
    // ✈️ Lietadlá bez kartičky: mávnutia na lietadlá, ktorých typ nepoznáme alebo nie je v Atlase (30 dní)
    const mysteryMap = new Map();
    let wavesTyped = 0, wavesMissing = 0;
    for (const r of all("SELECT w.hex, COALESCE(p.type,'') AS type, COALESCE(p.call,'') AS call, COUNT(*) AS n FROM wavelog w LEFT JOIN planes p ON p.day=w.day AND p.hex=w.hex WHERE w.day >= ? GROUP BY w.hex, p.type, p.call", dayAgo(29))) {
      const type = String(r.type || "").toUpperCase();
      if (type && ATLAS_TYPES.has(tAlias(type))) { wavesTyped += r.n; continue; }
      wavesMissing += r.n;
      const al = /^[A-Z]{3}\d/.test(r.call) ? r.call.slice(0, 3) : "";
      const key = type || "bez typu" + (al ? " · " + al : "");
      const m = mysteryMap.get(key) || {type: key, known: !!type, waves: 0, planes: new Set(), calls: []};
      m.waves += r.n; m.planes.add(r.hex);
      if (r.call && m.calls.length < 3 && !m.calls.includes(r.call)) m.calls.push(r.call);
      mysteryMap.set(key, m);
    }
    const mystery = [...mysteryMap.values()].sort((a, b) => b.waves - a.waves).slice(0, 25)
      .map(m => ({type: m.type, kind: m.known ? "typ mimo Atlasu" : "databáza typ nepozná", waves: m.waves, planes: m.planes.size, example: m.calls.join(" ")}));
    const missShare = pct(wavesMissing, wavesMissing + wavesTyped);
    const r1 = n => n == null ? null : Math.round(n * 10) / 10;
    const share = (a, b) => b ? Math.round(a / b * 100) : null;
    const firstGps = share(rc("first_gps") + rc("first_location"), radarFirst), firstOff = share(rc("first_unavailable") + rc("first_stale"), radarFirst);
    const d814 = cohorts.find(r => r.d8_14Eligible > 0);
    const oneDay = segments.activeDays30[0]?.players || 0;
    const rate429 = radar.sources.some(s => s.status === 429);
    // stav: ok (dobré), warn (pozor), bad (problém), "" (len informácia)
    const lvl = (v, warn, bad, higherBetter = true) => v == null ? "" : higherBetter ? (v < bad ? "bad" : v < warn ? "warn" : "ok") : (v > bad ? "bad" : v > warn ? "warn" : "ok");
    const trendLvl = (a, b) => !b ? "" : a >= b * 0.9 ? "ok" : a >= b * 0.6 ? "warn" : "bad";
    const P = (area, label, value, unit, prev, status, note) => ({area, label, value, unit: unit || "", prev: prev ?? null, status: status || "", note});
    const ofN = (a, b, what) => b ? nfmt(a) + " z " + nfmt(b) + " " + what : "Zatiaľ bez údajov.";
    const nfmt = v => String(v ?? 0);
    const picture = [
      P("Rast", "Noví hráči za 7 dní", newNow, "", newPrev, trendLvl(newNow, newPrev), newNow ? "Predchádzajúcich 7 dní: " + newPrev + "." : "Tento týždeň neprišiel nikto nový."),
      P("Rast", "Aktívni hráči za 7 dní", wau, "", activePrev, trendLvl(wau, activePrev), "Hráči, ktorí za 7 dní aspoň raz otvorili appku."),
      P("Rast", "Verné jadro (4+ dni z 7)", coreNow, "", corePrev, trendLvl(coreNow, corePrev), "Hráči, ktorí hrajú skoro každý deň. Ich počet ukazuje, či hra drží."),
      P("Prvý dojem", "Nový hráč do 24 h overene zamáva", metrics.activation24.percent, "%", null, lvl(metrics.activation24.percent, 50, 25), ofN(metrics.activation24.completed, metrics.activation24.eligible, "nových hráčov zamávalo hneď v prvý deň.")),
      P("Prvý dojem", "Obloha pri prvom pohľade čaká na polohu", firstGps, "%", null, lvl(firstGps, 25, 50, false), "Kým appka nemá polohu, hráč nevidí, čomu zamávať."),
      P("Prvý dojem", "Radar pri prvom pohľade nedostupný", firstOff, "%", null, lvl(firstOff, 5, 15, false), "Bez spojenia alebo pri výpadku zdroja dát hráč vidí prázdnu oblohu."),
      P("Návraty", "Návrat na druhý deň", metrics.returnNextDay.percent, "%", null, lvl(metrics.returnNextDay.percent, 25, 12), ofN(metrics.returnNextDay.completed, metrics.returnNextDay.eligible, "nových hráčov sa vrátilo na druhý deň.")),
      P("Návraty", "Návrat v druhom týždni", d814 ? d814.d8_14 : null, "%", null, lvl(d814 ? d814.d8_14 : null, 20, 10), d814 ? ofN(d814.d8_14Returned, d814.d8_14Eligible, "hráčov z týždňa " + d814.week + " hralo aj v 2. týždni.") : "Zatiaľ žiadny týždeň nie je dosť starý."),
      P("Návraty", "Prišli len na 1 deň (30 dní)", share(oneDay, mau), "%", null, lvl(share(oneDay, mau), 50, 70, false), ofN(oneDay, mau, "hráčov aktívnych za 30 dní hralo len jeden deň.")),
      P("Hra", "Mávnutia za 7 dní", wavesNow, "", wavesPrev, trendLvl(wavesNow, wavesPrev), "Mávalo " + wav7 + " hráčov (predtým " + wav7Prev + "), priemerne " + (wav7 ? Math.round(wavesNow / wav7) : 0) + " mávnutí na hráča."),
      P("Hra", "Úspešné overenie mávnutia", kpi.verified7, "%", null, lvl(kpi.verified7, 90, 75), "Najčastejší neúspech: " + ((reasonGroups.find(r => r.why !== "overené") || {}).why || "žiadny") + "."),
      P("Hra", "Nové kartičky za 7 dní", cardsNow, "", cardsPrev, trendLvl(cardsNow, cardsPrev), "Keď klesá, hráčom dochádzajú nové kartičky na zbieranie."),
      P("Lietadlá", "Mávnutia na lietadlá bez kartičky (30 dní)", missShare, "%", null, lvl(missShare, 5, 15, false), mystery.length ? "Najčastejšie: " + mystery.slice(0, 3).map(m => m.type + " (" + m.waves + ")").join(", ") + ". Zoznam je v tabuľke Lietadlá bez kartičky." : "Všetky zamávané lietadlá majú kartičku."),
      P("Spolu", "Zdieľanie, pozvánky a darčeky za 7 dní", socialNow, "", socialPrev, socialNow ? "ok" : "bad", socialNow ? "Hráči posielajú hru ďalej." : "Hru zatiaľ nikto neposiela ďalej, nových hráčov to nepriťahuje."),
      P("Spolu", "Odbery upozornení", share(kpi.pushSubs, kpi.users), "%", null, lvl(share(kpi.pushSubs, kpi.users), 20, 8), ofN(kpi.pushSubs, kpi.users, "hráčov má zapnuté upozornenia, ktoré ich vedia vrátiť do hry.")),
      P("Spolu", "Appka pridaná na plochu", share(pwaDays, launchDays), "%", null, lvl(share(pwaDays, launchDays), 30, 15), "Podiel otvorení z ikony na ploche. Takí hráči sa vracajú častejšie."),
      P("Krajiny", "Hráči z Česka za 7 dní", czPlayers, "", null, "", czPlayers ? "Zamávali " + czWaves + "-krát." : "Z Česka zatiaľ nikto nemával."),
      P("Krajiny", "Appka po česky", share(csDays, langDays), "%", null, "", langDays ? "Podiel otvorení v češtine za 7 dní." : "Údaj sa začne zbierať od tejto verzie."),
      P("Prevádzka", "Zlyhané obnovy radaru za 7 dní", snapNow, "", snapPrev, lvl(snapNow, 30, 150, false), (rate429 ? "Niektorý zdroj dát práve odmieta dotazy (limit). " : "") + "Pri zlyhaní hráči chvíľu vidia staršie polohy lietadiel."),
      P("Prevádzka", "Chyby appky za 7 dní", errNow, "", errPrev, lvl(errNow, 20, 60, false), "Zoznam je v časti Technika."),
    ].map(r => ({...r, value: r1(r.value)}));
    let dbBytes = null; try { dbBytes = this.ctx.storage.sql?.databaseSize ?? null; } catch (e) {}
    return {generated: new Date(now).toISOString(), today, range, picture, mystery, langs, speed, radarSpeed, kpi, metrics, days, cohorts, segments, hours, weekdays, regions, towns, types, planes, reasons, reasonGroups, emoji, funnel, usage, journal, radarUsage, hangarUsage, hangarWindow, collectorUsage, collectorWindow, platforms, versions, sig, errors, radar, dbBytes,
      users: kpi.users, pushSubs: kpi.pushSubs, teams: kpi.teams};
  }
  // Snímku obnovuje časovač; dotaz klienta ju obnoví len vtedy, keď časovač zaspal.
  async snapshot(force = false) {
    const previous = this.lastRadarSnapshot();
    if (previous && !force) {
      const since = Date.now() - (previous.f || previous.t);
      if (since < this.radarInterval() + 4e3) return previous;
    }
    if (this._radarSnapP) return this._radarSnapP;
    if (Date.now() < (this._radarSnapRetryAt || 0)) return previous;
    this._radarSnapP = this.refreshRadarSnapshot(previous).finally(() => { this._radarSnapP = null; });
    return this._radarSnapP;
  }
  radarWanted(now = Date.now()) { return now - (this._radarWant || 0) < RADAR_IDLE; }
  // čas ďalšej snímky (pre plánovač klienta a pre časovač)
  radarNextAt() {
    const sn = this.lastRadarSnapshot();
    return Math.max(Date.now(), (this._radarNextAt || (sn ? (sn.f || sn.t) + this.radarInterval() : Date.now())));
  }
  async radarTick() {
    const now = Date.now();
    if (!this.radarWanted(now) || now < (this._radarNextAt || 0) - 500) return;
    this._radarNextAt = now + this.radarInterval();
    try { await this.snapshot(true); } catch (e) { this.bump("snap_fail"); }
  }
  async refreshRadarSnapshot(previous) {
    let same = false;
    for (const i of this.radarOrder()) {
      const feed = await this.radarFeed(i, RADAR_REGION);
      if (!feed) continue;
      // zdroj odpovedal, len ešte nemá novšie dáta – to nie je výpadok (v173)
      if (previous && feed.at <= previous.t) { same = true; continue; }
      // Veľká prázdna snímka po plnej oblohe môže byť výpadok pokrytia.
      if (!feed.ac.length && previous?.m.size > 10 && Date.now() - previous.t < RADAR_PREVIEW_AGE) continue;
      const ac = feed.ac.slice(0, 2000).map(a => {
        const clean = privateAircraft(a);
        if (clean.dbFlags & 12 || clean.hex.startsWith("~") || !clean.r || normalizeType(clean.t)) return clean;
        const last = previous?.m.get(cleanHex(clean.hex));
        const type = last && !(last.dbFlags & 12) && last.r === clean.r ? normalizeType(last.t) : "";
        return type ? {...clean, t: type} : clean;
      });
      const saved = {t: feed.at, f: Date.now(), provider: ADSB_NAMES[i], ac};
      this.setMeta("radar_snapshot", JSON.stringify(saved));
      this.setMeta("upstream", feed.at);
      return this._radarSnap = {t: saved.t, f: saved.f, provider: saved.provider, m: new Map(ac.map(a => [cleanHex(a.hex), a]))};
    }
    this._radarSnapRetryAt = Date.now() + 5e3;
    this.bump(same ? "snap_same" : "snap_fail");
    return previous;
  }
  // v226: záložný výrez okolo hráča (zaokrúhlená poloha, zdieľaná cache 12 s), keď spoločná snímka nie je čerstvá
  async radarLocal(la, lo, r) {
    const path = "point/" + (Math.round(la * 4) / 4).toFixed(2) + "/" + (Math.round(lo * 4) / 4).toFixed(2) + "/" + Math.min(100, Math.ceil(r / 10) * 10 + 20);
    for (const i of this.radarOrder()) {
      // zdroj sa práve pýtal na veľkú snímku – počkaj na jeho minimálny odstup (najviac 2 s)
      const wait = (this.radarStatus(i).lastTry || 0) + 1800 - Date.now();
      if (wait > 0 && wait <= 2000) await new Promise(ok => setTimeout(ok, wait));
      const feed = await this.radarFeed(i, path);
      if (!feed) continue;
      this.bump("snap_local");
      return {t: feed.at, f: Date.now(), provider: ADSB_NAMES[i], m: new Map(feed.ac.slice(0, 600).map(a => [cleanHex(a.hex), privateAircraft(a)]))};
    }
    return null;
  }
  async fillPlaneType(plane, hex) {
    if (plane.type || plane.priv || plane.ground || !/^[0-9a-f]{6}$/.test(hex)) return plane;
    const cache = this._aircraftTypes || (this._aircraftTypes = new Map());
    let entry = cache.get(hex);
    if (!entry || Date.now() >= entry.until) {
      if (cache.size >= 512) cache.delete(cache.keys().next().value);
      entry = {until: Date.now() + 2 * 60e3};
      entry.pending = (async () => {
        try {
          const response = await fetch("https://api.adsbdb.com/v0/aircraft/" + hex, {
            headers: {"User-Agent": UA}, signal: AbortSignal.timeout(1500)
          });
          if (!response.ok) return;
          const ac = (await response.json()).response?.aircraft;
          if (String(ac?.mode_s || "").toLowerCase() !== hex) return;
          // BL13 je interný kód presného modelu, ktorý zdroj eviduje len ako GLID.
          entry.type = normalizeType(ac.icao_type) || (/^L[ -]?13A?\s+BLAN[IÍ]K$/i.test(String(ac.type || "").trim()) ? "BL13" : "");
          if (entry.type) entry.until = Date.now() + 3600e3;
        } catch (e) {}
      })();
      cache.set(hex, entry);
    }
    await entry.pending;
    return entry.type ? {...plane, type: entry.type} : plane;
  }
  /* ============ v227 🏆 pre skúsených zberateľov ============ */
  // týždenné rekordy z overených mávnutí: najvyššie (m), najrýchlejšie (km/h), najďalej od hráča (km)
  recordWave(id, vp, ty, now) {
    const wk = this.week(now), put = (cat, v) => {
      if (!(v > 0)) return;
      this.sql.exec("INSERT INTO wrec(wk, cat, id, v, ty, t) VALUES(?, ?, ?, ?, ?, ?) ON CONFLICT(wk, cat, id) DO UPDATE SET v=excluded.v, ty=excluded.ty, t=excluded.t WHERE excluded.v > wrec.v", wk, cat, id, v, ty || "", now);
    };
    if (typeof vp.alt === "number" && vp.alt > 0 && vp.alt <= 50000) put("alt", Math.round(vp.alt * 0.3048));
    if (typeof vp.gs === "number" && vp.gs > 0 && vp.gs < 750) put("spd", Math.round(vp.gs * 1.852));
    if (typeof vp.km === "number" && vp.km > 0 && vp.km <= 60) put("far", Math.round(vp.km * 10) / 10);
    this._recs = null;
  }
  recordTop(wk, cat, n = 5) {
    return this.sql.exec("SELECT r.id, r.v, r.ty, n.nick, i.kid FROM wrec r LEFT JOIN nicks n ON n.id = r.id LEFT JOIN ids i ON i.id = r.id WHERE r.wk=? AND r.cat=? ORDER BY r.v DESC, r.t LIMIT ?", wk, cat, n).toArray();
  }
  /* ============ v249 🏆 Víťazi: denné poradie, výsledky týždňa, medaily, súper týždňa ============ */
  who(id, me) {
    if (id === me) return {n: "Ty", ...this.adm(id), me: true};
    const x = this.row("SELECT n.nick, i.kid FROM ids i LEFT JOIN nicks n ON n.id = i.id WHERE i.id=?", id) || {};
    return {n: x.kid || !x.nick ? "Spotter" : x.nick, ...this.adm(id)};
  }
  // ligové mávnutia od–do (bez „do“), zostupne
  leagueSums(from, to) { return this.sql.exec("SELECT id, SUM(n) AS n, COUNT(*) AS dy FROM idday WHERE day >= ? AND day < ? AND n > 0 GROUP BY id ORDER BY n DESC, id LIMIT 30000", from, to).toArray(); }
  // počet rôznych typov, ktorým hráč zamával do ligy
  typeSums(from, to) {
    const m = new Map();
    for (const r of this.sql.exec("SELECT DISTINCT w.id AS id, p.type AS type FROM wavelog w JOIN planes p ON p.day=w.day AND p.hex=w.hex WHERE w.day >= ? AND w.day < ? AND w.lg=1 AND p.type IS NOT NULL AND p.type <> ''", from, to).toArray()) {
      const s = m.get(r.id) || new Set(); s.add(tAlias(r.type)); m.set(r.id, s);
    }
    return [...m].map(([id, s]) => ({id, n: s.size})).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  }
  // miesto = koľko hráčov má viac + 1 (rovnaký počet = rovnaké miesto)
  placeOf(list, id) { const i = list.findIndex(r => r.id === id); return i < 0 ? 0 : list.findIndex(r => r.n === list[i].n) + 1; }
  podium(list, me, limit = 3) { return list.slice(0, limit).map(r => ({r: this.placeOf(list, r.id), ...this.who(r.id, me), w: r.n})); }
  nextDay(d, n = 1) { return new Date(Date.parse(d + "T12:00:00Z") + n * 86400e3).toISOString().slice(0, 10); }
  // uzávierka minulého týždňa: denné súčty žijú len 8 dní, preto sa výsledok uloží v pondelok (najneskôr v utorok)
  closeWeek(now) {
    const wk = this.week(now), pw = this.nextDay(wk, -7);
    if (this.getMeta("wkres") === pw) return pw;
    if (this.day(now) <= this.nextDay(wk)) {
      const list = this.leagueSums(pw, wk), types = new Map(this.typeSums(pw, wk).map(r => [r.id, r.n]));
      for (const r of list) {
        const place = this.placeOf(list, r.id);
        this.sql.exec("INSERT OR REPLACE INTO wkres(wk, id, n, ty, dy, place, med) VALUES(?, ?, ?, ?, ?, ?, ?)", pw, r.id, r.n, types.get(r.id) || 0, r.dy, place, list.length >= 3 && place <= 3 ? place : 0);
      }
    }
    // medaily ostávajú, bežné výsledky len na porovnanie s predošlými týždňami
    this.sql.exec("DELETE FROM wkres WHERE med=0 AND wk < ?", this.nextDay(wk, -21));
    this.sql.exec("DELETE FROM rivals WHERE wk < ?", this.nextDay(wk, -14));
    this.setMeta("wkres", pw);
    return pw;
  }
  medalsOf(id) { const m = [0, 0, 0]; for (const r of this.sql.exec("SELECT med, COUNT(*) AS c FROM wkres WHERE id=? AND med > 0 GROUP BY med", id).toArray()) m[r.med - 1] = r.c; return m; }
  // ⚔️ súper týždňa: hráč s podobným výsledkom z minulého týždňa; dvojica je spravidla vzájomná
  rivalFor(id, now) {
    if (this.isKid(id)) return null;
    const wk = this.week(now), pw = this.closeWeek(now), to = this.nextDay(wk, 7);
    const sum = x => (this.row("SELECT SUM(n) AS s FROM idday WHERE day >= ? AND id=?", wk, x) || {}).s | 0;
    let r = this.row("SELECT rid, ok FROM rivals WHERE wk=? AND id=?", wk, id);
    if (!r) {
      let list = this.sql.exec("SELECT id, n FROM wkres WHERE wk=?", pw).toArray(), me = list.find(x => x.id === id);
      if (!me) { list = this.leagueSums(wk, to); me = list.find(x => x.id === id); }
      if (!me) return null;
      const last = (this.row("SELECT rid FROM rivals WHERE wk=? AND id=?", pw, id) || {}).rid;
      const has = new Set(this.sql.exec("SELECT id FROM rivals WHERE wk=?", wk).toArray().map(x => x.id));
      const best = list.filter(x => x.id !== id && this.row("SELECT 1 AS x FROM nicks n JOIN ids i ON i.id=n.id WHERE n.id=? AND COALESCE(i.kid,0)=0 AND n.nick <> '' AND n.lc <> 'spotter'", x.id))
        .sort((a, b) => (has.has(a.id) - has.has(b.id)) || ((a.id === last) - (b.id === last)) || Math.abs(a.n - me.n) - Math.abs(b.n - me.n))[0];
      if (!best) return null;
      this.sql.exec("INSERT OR IGNORE INTO rivals(wk, id, rid) VALUES(?, ?, ?)", wk, id, best.id);
      const mine = this.row("SELECT nick FROM nicks WHERE id=?", id);
      if (!has.has(best.id) && mine?.nick && lc(mine.nick) !== "spotter") this.sql.exec("INSERT OR IGNORE INTO rivals(wk, id, rid) VALUES(?, ?, ?)", wk, best.id, id);
      r = {rid: best.id, ok: 0};
    }
    return {...this.who(r.rid, id), w: sum(r.rid), my: sum(id), ok: !!r.ok};
  }
  // včerajšok: raz spočítaný pre všetkých, mená sa dopĺňajú až pri odpovedi
  dayResult(now) {
    const day = this.nextDay(this.day(now), -1), to = this.day(now);
    if (this._day && this._day.day === day && now - this._day.t < 600e3) return this._day;
    const list = this.leagueSums(day, to), types = this.typeSums(day, to), rank = {u: 1, r: 2, e: 3, l: 4};
    const rare = this.sql.exec("SELECT w.id AS id, p.type AS type, MIN(w.t) AS t FROM wavelog w JOIN planes p ON p.day=w.day AND p.hex=w.hex WHERE w.day=? AND w.lg=1 AND p.type <> '' GROUP BY w.id, p.type", day).toArray()
      .map(r => ({...r, type: tAlias(r.type), k: rank[tierOf(r.type)] || 0})).filter(r => r.k).sort((a, b) => b.k - a.k || a.t - b.t)[0] || null;
    // 🚀 skokan: porovnanie hráča s jeho vlastným priemerom z predošlých dní (aspoň 2 dni)
    let jump = null;
    for (const r of list) {
      const p = this.row("SELECT AVG(n) AS a, COUNT(*) AS c FROM idday WHERE id=? AND day < ? AND n > 0", r.id, day), x = p && p.c >= 2 && p.a > 0 ? r.n / p.a : 0;
      if (r.n >= 5 && x >= 1.5 && (!jump || x > jump.x)) jump = {id: r.id, x: Math.round(x * 10) / 10};
    }
    const planes = (this.row("SELECT COUNT(DISTINCT hex) AS c FROM wavelog WHERE day=? AND lg=1", day) || {c: 0}).c;
    return this._day = {day, t: now, list, types, rare, jump, planes};
  }
  recapFor(id, now) {
    const D = this.dayResult(now), kid = this.isKid(id), i = D.list.findIndex(r => r.id === id), my = i < 0 ? 0 : D.list[i].n, place = this.placeOf(D.list, id);
    const nc = this.sql.exec("SELECT MIN(t) AS f FROM catches WHERE id=? AND ok=1 AND type IS NOT NULL AND type <> '' GROUP BY type", id).toArray().filter(r => this.day(r.f) === D.day).length;
    const d = {day: D.day, players: D.list.length, planes: D.planes, me: {n: my, nc}};
    if (kid) return {kid: 1, d}; // detský režim: len vlastný včerajšok, bez poradia a mien
    if (D.list.length >= 3) {
      const up = place > 1 ? D.list.filter(r => r.n > my).pop() : null, T = D.types;
      d.me.r = place; d.me.gap = up ? up.n - my + 1 : 0;
      d.top = this.podium(D.list, id);
      if (D.rare) d.rare = {...this.who(D.rare.id, id), ty: D.rare.type};
      if (T[0] && T[0].n >= 3) d.types = {...this.who(T[0].id, id), c: T[0].n};
      if (D.jump) d.jump = {...this.who(D.jump.id, id), x: D.jump.x};
    }
    const pw = this.closeWeek(now), list = this.sql.exec("SELECT id, n, ty, dy, place, med FROM wkres WHERE wk=? ORDER BY n DESC, id", pw).toArray();
    let wk = null;
    if (list.length >= 3) {
      const me = list.find(r => r.id === id), prev = this.row("SELECT place FROM wkres WHERE wk=? AND id=?", this.nextDay(pw, -7), id), by = k => [...list].sort((a, b) => b[k] - a[k] || b.n - a.n)[0], T = by("ty"), L = by("dy");
      const rv = this.row("SELECT rid FROM rivals WHERE wk=? AND id=? AND ok=1", pw, id);
      wk = {wk: pw, players: list.length, top: this.podium(list, id), me: me ? {n: me.n, r: me.place, med: me.med, prev: prev ? prev.place : 0} : {n: 0},
        ...(T.ty >= 3 ? {types: {...this.who(T.id, id), c: T.ty}} : {}), ...(L.dy >= 3 ? {loyal: {...this.who(L.id, id), c: L.dy}} : {}),
        ...(rv && me ? {rival: {...this.who(rv.rid, id), w: (list.find(r => r.id === rv.rid) || {n: 0}).n, my: me.n}} : {})};
    }
    return {d, wk, rival: this.rivalFor(id, now), med: this.medalsOf(id)};
  }
  rankFor(id, v, now) {
    const today = this.day(now), wk = this.week(now);
    if (v === "fame") {
      const pw = this.closeWeek(now), rows = this.sql.exec("SELECT wk, id, n, med FROM wkres WHERE med > 0 AND wk >= ? ORDER BY wk DESC, med, id", this.nextDay(pw, -63)).toArray(), weeks = [];
      for (const r of rows) { let w = weeks.find(x => x.wk === r.wk); if (!w) weeks.push(w = {wk: r.wk, top: []}); if (w.top.length < 6) w.top.push({r: r.med, ...this.who(r.id, id), w: r.n}); }
      return {weeks, med: this.medalsOf(id)};
    }
    const list = v === "types" ? this.typeSums(wk, this.nextDay(wk, 7)) : this.leagueSums(today, this.nextDay(today));
    const place = this.placeOf(list, id), mine = list.find(r => r.id === id), up = mine && place > 1 ? list.filter(r => r.n > mine.n).pop() : null;
    const rows = this.podium(list, id, 10);
    if (mine && !rows.some(r => r.me)) rows.push({r: place, ...this.who(id, id), w: mine.n});
    return {rows, rank: place, of: list.length, gap: up ? up.n - mine.n + 1 : 0};
  }
  // 📣 ráno o 8:00: výsledky len pre toho, kto si ich zapol a za posledné 3 dni mával
  morningPush(now) {
    const D = this.dayResult(now), today = this.day(now), pw = this.closeWeek(now), monday = today === this.week(now);
    let sent = 0;
    for (const s of this.sql.exec("SELECT id FROM subs WHERE am=1 LIMIT 5000").toArray()) {
      if (!this.row("SELECT 1 AS x FROM idday WHERE id=? AND day >= ? AND n > 0", s.id, this.nextDay(today, -3))) continue;
      const w = monday ? this.row("SELECT place, n FROM wkres WHERE wk=? AND id=?", pw, s.id) : null, r = this.placeOf(D.list, s.id), first = D.list[0];
      let title = "📣 Včera na oblohe", body, src = null;
      if (w) { title = "🏆 Týždeň sa skončil"; body = "Tvoje miesto v lige: " + w.place + ". Pozri si víťazov a súpera na tento týždeň."; }
      else if (D.list.length < 3) continue;
      else if (r) body = "Tvoje miesto: " + r + ". · " + D.list.find(x => x.id === s.id).n + " 👋 Pozri si, kto vyhral.";
      else { src = first.id; body = "Víťaz dňa: " + this.who(first.id, s.id).n + " · " + first.n + " 👋 Dnes môžeš vyhrať ty."; }
      if (this.notify(s.id, title, body, "./#vcera", false, now + 4 * 3600e3, src)) { sent++; this.bump("am_push"); }
    }
    return sent;
  }
  // 🏅 predbehli ťa v lige: najviac raz denne a len pre toho, kto si to zapol
  overtakePush(now) {
    const wk = this.week(now), list = this.leagueSums(wk, this.nextDay(wk, 7));
    let sent = 0;
    for (const s of this.sql.exec("SELECT id FROM subs WHERE ov=1 LIMIT 5000").toArray()) {
      const r = this.placeOf(list, s.id); if (!r) continue;
      const [w0, r0] = (this.getMeta("ov:" + s.id) || "").split(":"), my = list.find(x => x.id === s.id).n;
      this.setMeta("ov:" + s.id, wk + ":" + r);
      if (w0 !== wk || r <= Number(r0) || !this.rate("ovp:" + s.id, 1, 86400e3)) continue;
      const up = list.filter(x => x.n > my).pop();
      if (this.notify(s.id, "🏅 Predbehli ťa v lige", "Tvoje miesto: " + r + ". Na " + this.who(up.id, s.id).n + " ti chýba " + (up.n - my + 1) + " 👋", "./#liga", false, now + 3 * 3600e3, up.id)) { sent++; this.bump("ov_push"); }
    }
    return sent;
  }
  recordsFor(id, now) {
    const wk = this.week(now), prevWk = this.week(now - 7 * 86400e3), name = r => r.kid || !r.nick ? "Spotter" : r.nick;
    const cats = ["alt", "spd", "far"].map(cat => {
      const top = this.recordTop(wk, cat), mine = id ? this.row("SELECT v, ty FROM wrec WHERE wk=? AND cat=? AND id=?", wk, cat, id) : null;
      const rank = mine ? ((this.row("SELECT COUNT(*) AS c FROM wrec WHERE wk=? AND cat=? AND v > ?", wk, cat, mine.v) || {c: 0}).c + 1) : 0;
      const prev = this.recordTop(prevWk, cat, 1)[0];
      return {cat, rows: top.map(r => ({n: r.id === id ? "Ty" : name(r), ...this.adm(r.id), v: r.v, ty: r.ty, me: r.id === id})),
        mine: mine ? {v: mine.v, ty: mine.ty, rank} : null, prev: prev ? {n: prev.id === id ? "Ty" : name(prev), ...this.adm(prev.id), v: prev.v, ty: prev.ty, me: prev.id === id} : null};
    });
    return {wk, cats, master: this.masterState(id, now)};
  }
  /* ============ v238 📅 Ročník: každý rok nová zbierka typov od nuly ============ */
  // pečiatka ročníka: prvé overené mávnutie typu v danom roku (rok podľa času mávnutia v Bratislave)
  yearStamp(id, ty, at) {
    const y = this.day(at).slice(0, 4);
    if (Number(y) < YEAR_FROM || !ty) return null;
    this.sql.exec("INSERT OR IGNORE INTO yseen(y, id, type, t) VALUES(?, ?, ?, ?)", y, id, tAlias(ty), at);
    const fresh = !!(this.row("SELECT changes() AS c") || {c: 0}).c;
    if (fresh) this._year27 = null;
    return {y, type: tAlias(ty), t: at, fresh, n: (this.row("SELECT COUNT(*) AS c FROM yseen WHERE y=? AND id=?", y, id) || {c: 0}).c};
  }
  // v240: 👑 Šampión typu – najviac overených stretnutí s typom; pri rovnosti ostáva ten, kto počet dosiahol skôr
  typeSeed() {
    if (this.getMeta("tenc-v240")) return;
    const sum = new Map();
    for (const r of this.sql.exec("SELECT id, type, COUNT(*) AS n, MAX(t) AS last FROM catches WHERE ok=1 AND type IS NOT NULL AND type<>'' GROUP BY id, type").toArray()) {
      const k = tAlias(r.type) + "|" + r.id, x = sum.get(k); if (x) { x.n += r.n; x.last = Math.max(x.last, r.last); } else sum.set(k, {type: tAlias(r.type), id: r.id, n: r.n, last: r.last});
    }
    for (const x of sum.values()) this.sql.exec("INSERT OR IGNORE INTO tenc(type, id, n, last) VALUES(?, ?, ?, ?)", x.type, x.id, x.n, x.last);
    this.setMeta("tenc-v240", "1");
  }
  champOf(type) { return this.row("SELECT id, n FROM tenc WHERE type=? AND n>=? ORDER BY n DESC, last, id LIMIT 1", type, CHAMP_MIN); }
  champWave(id, ty, at) {
    this.typeSeed();
    const type = tAlias(ty), was = this.champOf(type);
    this.sql.exec("INSERT INTO tenc(type, id, n, last) VALUES(?, ?, 1, ?) ON CONFLICT(type, id) DO UPDATE SET n = n + 1, last = excluded.last", type, id, at);
    const top = this.champOf(type), n = this.row("SELECT n FROM tenc WHERE type=? AND id=?", type, id).n, me = !!top && top.id === id, won = me && (!was || was.id !== id);
    this._champs = null;
    if (won && was) {
      const x = this.row("SELECT n.nick, i.kid FROM ids i LEFT JOIN nicks n ON n.id = i.id WHERE i.id=?", id) || {}, old = this.row("SELECT kid FROM ids WHERE id=?", was.id);
      if (old && !old.kid && this.row("SELECT 1 AS x FROM subs WHERE id=?", was.id) && this.rate("crown:" + was.id, 1, 86400e3))
        this.notify(was.id, "👑 Tvoja koruna má nového majiteľa", (TYPES_SRV[type] || type) + ": " + (x.kid || !x.nick ? "Spotter" : x.nick) + " má " + n + " stretnutí. Získaj ju späť!", "./", false, at + 6 * 3600e3, id);
    }
    return {type, n, me, won, gap: top && !me ? top.n - n + 1 : n < CHAMP_MIN ? CHAMP_MIN - n : 0};
  }
  // koruny všetkých typov: mená len prezývky, deti ako Spotter
  champsFor(id, now) {
    this.typeSeed();
    if (!this._champs || now - this._champs.t > 60e3) {
      const tops = new Map();
      for (const r of this.sql.exec("SELECT t.type, t.id, t.n, x.nick, i.kid FROM tenc t LEFT JOIN ids i ON i.id = t.id LEFT JOIN nicks x ON x.id = t.id WHERE t.n>=? ORDER BY t.n DESC, t.last, t.id", CHAMP_MIN).toArray()) if (!tops.has(r.type)) tops.set(r.type, r);
      this._champs = {t: now, tops};
    }
    const tops = {}, mine = {};
    for (const [type, r] of this._champs.tops) tops[type] = {n: r.id === id ? "Ty" : r.kid || !r.nick ? "Spotter" : r.nick, ...this.adm(r.id), c: r.n, me: r.id === id};
    if (id) for (const r of this.sql.exec("SELECT type, n FROM tenc WHERE id=?", id).toArray()) mine[r.type] = r.n;
    return {tops, mine, min: CHAMP_MIN};
  }
  // poradie ročníka: najviac typov, pri rovnosti ten, kto počet dosiahol skôr
  yearFor(id, now) {
    const y = String(Math.max(YEAR_FROM, Number(this.day(now).slice(0, 4))));
    if (!this._year27 || this._year27.y !== y || now - this._year27.t > 60e3)
      this._year27 = {y, t: now, all: this.sql.exec("SELECT id, COUNT(*) AS n, MAX(t) AS last FROM yseen WHERE y=? GROUP BY id ORDER BY n DESC, last, id", y).toArray()};
    const all = this._year27.all, at = id ? all.findIndex(r => r.id === id) : -1;
    const rows = all.slice(0, 10).map(r => { const x = this.row("SELECT n.nick, i.kid FROM ids i LEFT JOIN nicks n ON n.id = i.id WHERE i.id=?", r.id) || {}; return {n: r.id === id ? "Ty" : x.kid || !x.nick ? "Spotter" : x.nick, ...this.adm(r.id), c: r.n, me: r.id === id}; });
    const mine = {};
    if (id) for (const r of this.sql.exec("SELECT y, type, t FROM yseen WHERE id=?", id).toArray()) (mine[r.y] = mine[r.y] || {})[r.type] = r.t;
    return {y, started: Number(this.day(now).slice(0, 4)) >= YEAR_FROM, players: all.length, rows, rank: at + 1, n: at < 0 ? 0 : all[at].n, mine};
  }
  // 🏅 majstrovská výzva týždňa – jedna ťažšia úloha, strieda sa každý týždeň, počíta sa z overených mávnutí
  masterOf(wk) { return MASTER[Math.floor(Date.parse(wk + "T12:00:00Z") / (7 * 86400e3)) % MASTER.length]; }
  masterState(id, now) {
    const wk = this.week(now), m = this.masterOf(wk);
    const winners = (this.row("SELECT COUNT(*) AS c FROM masterwin WHERE wk=?", wk) || {c: 0}).c;
    if (!id) return {key: m.key, goal: m.goal, prog: 0, done: false, winners};
    let prog = 0;
    const rows = this.sql.exec("SELECT t, type FROM wavewhy WHERE id=? AND ok=1 AND t >= ? ORDER BY t LIMIT 2000", id, this.dayStart(wk)).toArray();
    if (m.key === "ten") prog = new Set(rows.map(r => r.type).filter(Boolean)).size;
    else if (m.key === "rare") prog = rows.some(r => r.type && ["r", "e", "l"].includes(tierOf(r.type))) ? 1 : 0;
    else if (m.key === "days") prog = new Set(rows.map(r => this.day(r.t))).size;
    else if (m.key === "trio") for (let i = 0; i < rows.length; i++) {
      const set = new Set();
      for (let j = i; j < rows.length && rows[j].t - rows[i].t <= 10 * 60e3; j++) if (rows[j].type) set.add(rows[j].type);
      prog = Math.max(prog, set.size);
    }
    prog = Math.min(prog, m.goal);
    const done = prog >= m.goal;
    if (done) this.sql.exec("INSERT OR IGNORE INTO masterwin(wk, id, t) VALUES(?, ?, ?)", wk, id, now);
    const myT = done ? (this.row("SELECT t FROM masterwin WHERE wk=? AND id=?", wk, id) || {}).t : 0;
    return {key: m.key, goal: m.goal, prog, done, winners: done ? Math.max(winners, 1) : winners, order: done ? (this.row("SELECT COUNT(*) AS c FROM masterwin WHERE wk=? AND t <= ?", wk, myT) || {c: 1}).c : 0};
  }
  // 🎓 mentor: koľko pozvaných hráčov už má 5 a 20 kartičiek
  mentor(pid) {
    const r = this.row("SELECT SUM(CASE WHEN c >= 5 THEN 1 ELSE 0 END) AS m5, SUM(CASE WHEN c >= 20 THEN 1 ELSE 0 END) AS m20 FROM (SELECT (SELECT COUNT(*) FROM typeseq t WHERE t.id = r.id) AS c FROM refl r WHERE r.pid=?)", pid) || {};
    return {m5: r.m5 || 0, m20: r.m20 || 0};
  }
  // 📍 kde je teraz: najbližšie lietadlo daného typu v spoločnej snímke (SR, ČR a okolie)
  whereNow(types, la, lo, sn) {
    const now = Date.now(), out = [];
    for (const ty of types) {
      let best = null;
      for (const a of sn.m.values()) {
        if (a.lat == null || a.alt_baro === "ground" || normalizeType(a.t) !== ty || now - positionTime(a, sn.t) > RADAR_PLANE_AGE) continue;
        const km = distKm(la, lo, a.lat, a.lon);
        if (!best || km < best.km) best = {km, a};
      }
      if (!best) { out.push({ty, found: false}); continue; }
      const a = best.a, place = nearPlace(a.lat, a.lon);
      out.push({ty, found: true, km: Math.round(best.km), dir: compass(bearingDeg(la, lo, a.lat, a.lon)), hdg: typeof a.track === "number" ? compass(a.track) : "",
        place, alt: typeof a.alt_baro === "number" ? Math.round(a.alt_baro * 0.3048 / 100) * 100 : null,
        call: a.dbFlags & 12 ? "" : String(a.flight || "").trim().slice(0, 8), soon: (() => { const ap = approachMin(a, la, lo); return ap.t != null && ap.t >= 1 && ap.t <= 30 && ap.d <= 15 ? Math.round(ap.t) : null; })()});
    }
    return out;
  }
  // 🎯 lovecký zoznam: upozornenie, keď vybraný typ letí k hráčovi (raz za deň na typ)
  huntAlerts(list, subs, now) {
    const hunts = new Map();
    const names = new Map();
    for (const r of this.sql.exec("SELECT id, ty, nm FROM hunt LIMIT 20000").toArray()) { if (!hunts.has(r.id)) hunts.set(r.id, []); hunts.get(r.id).push(r.ty); if (r.nm) names.set(r.id + ":" + r.ty, r.nm); }
    const sent = new Set();
    if (!hunts.size) return sent;
    for (const s of subs) {
      const want = s.hunt === 0 ? null : hunts.get(s.id);
      if (!want) continue;
      let best = null;
      for (const a of list) {
        const ty = normalizeType(a.t);
        if (!want.includes(ty)) continue;
        const ap = approachMin(a, s.lat, s.lon), soon = ap.t != null && ap.t >= 1 && ap.t <= 15 && ap.d <= 10;
        if (!soon && ap.now > 12) continue;
        const t = soon ? ap.t : 0;
        if (!best || t < best.t) best = {t, ty};
      }
      if (!best || !this.rate("hunt:" + s.id + ":" + best.ty, 1, 86400e3)) continue;
      const mins = Math.round(best.t), name = names.get(s.id + ":" + best.ty) || TYPES_SRV[best.ty] || best.ty;
      if (this.notify(s.id, "🎯 Tvoj lov: " + name + (mins >= 1 ? " o " + mins + " min" : " je nad tebou"), "Lietadlo z tvojho loveckého zoznamu letí k tebe. Vyjdi von a zamávaj 👋", "./", false, now + (mins + 4) * 60e3)) { sent.add(s.id); this.bump("hunt_sent"); }
    }
    return sent;
  }
  // 🤝 väzba pozvaný → pozývajúci (anonymné verejné id); maže sa so zmazaním ktoréhokoľvek z nich
  refJoin(id, pid, now) { this.sql.exec("INSERT OR IGNORE INTO refl(id, pid, t, ok) VALUES(?, ?, ?, 0)", id, pid, now); }
  refOk(pid) { return (this.row("SELECT COUNT(*) AS c FROM refl WHERE pid=? AND ok=1", pid) || {c: 0}).c; }
  planeRes(a, la, lo) {
    if (a.alt_baro === "ground") return {known: true, found: true, ground: true, km: distKm(la, lo, a.lat, a.lon)};
    return {known: true, found: true, lat: a.lat, lon: a.lon, km: distKm(la, lo, a.lat, a.lon), call: a.dbFlags & 12 ? "" : String(a.flight || "").trim(), type: normalizeType(a.t), priv: !!(a.dbFlags & 12), alt: typeof a.alt_baro === "number" ? a.alt_baro : null, reg: a.dbFlags & 12 ? "" : String(a.r || "").toUpperCase().slice(0, 10), mil: !!(a.dbFlags & 1), emg: !!(a.emergency && a.emergency !== "none") || /^7[567]00$/.test(a.squawk || ""), gs: typeof a.gs === "number" ? a.gs : null};
  }
  fltWave(d, call, hex, type, town, emoji, now) {
    const fk = d + ":" + call + ":" + hex;
    this.sql.exec("INSERT INTO flt(fk, day, call, hex, type, t0, t1, n) VALUES(?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT(fk) DO UPDATE SET n = n + 1, t1 = excluded.t1, type = COALESCE(NULLIF(excluded.type, ''), type)", fk, d, call, hex, type || "", now, now);
    this.sql.exec("INSERT INTO fltw(fk, town, emoji, n) VALUES(?, ?, ?, 1) ON CONFLICT(fk, town, emoji) DO UPDATE SET n = n + 1", fk, town, emoji);
    const f = this.row("SELECT rt FROM flt WHERE fk=?", fk);
    if (f && !f.rt) {
      this.sql.exec("UPDATE flt SET rt=1 WHERE fk=?", fk);
      const job = this.fltRoute(fk, call);
      if (this.ctx.waitUntil) this.ctx.waitUntil(job);
    }
  }
  // trasa a číslo letu z verejnej databázy (adsbdb) – len raz na let
  async fltRoute(fk, call) {
    try {
      const r = await fetch("https://api.adsbdb.com/v0/callsign/" + encodeURIComponent(call), {headers: {"User-Agent": UA}, signal: AbortSignal.timeout(4000)});
      if (!r.ok) return;
      const fr = (await r.json()).response?.flightroute;
      if (!fr || typeof fr !== "object") return;
      const ap = v => String(v || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
      this.sql.exec("UPDATE flt SET iata=?, al=?, orig=?, dest=?, oi=?, di=? WHERE fk=?",
        String(fr.callsign_iata || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8), plainTxt(fr.airline?.name, 40),
        plainTxt(fr.origin?.municipality || fr.origin?.name, 40), plainTxt(fr.destination?.municipality || fr.destination?.name, 40),
        ap(fr.origin?.iata_code), ap(fr.destination?.iata_code), fk);
    } catch (e) {}
  }
  fltOut(f) {
    return {fk: f.fk, day: f.day, call: f.call, iata: f.iata || "", al: f.al || "", orig: f.orig || "", dest: f.dest || "", oi: f.oi || "", di: f.di || "", type: f.type || "", t0: f.t0, t1: f.t1, n: f.n};
  }
  async verifyPlane(hex, la, lo) {
    const sn = await this.snapshot();
    let known = !!sn && Date.now() - sn.t <= SNAPSHOT_AGE;
    const observed = sn?.m.get(hex);
    if (known && observed && Date.now() - positionTime(observed, sn.t) <= SNAPSHOT_AGE)
      return this.fillPlaneType(this.planeRes(observed, la, lo), hex);
    for (const i of this.radarOrder()) {
      const feed = await this.radarFeed(i, "hex/" + hex, true);
      if (!feed) continue;
      const a = feed.ac.find(item => cleanHex(item.hex) === hex);
      if (!a) { known = true; continue; }
      if (Date.now() - positionTime(a, feed.at) <= SNAPSHOT_AGE)
        return this.fillPlaneType(this.planeRes(a, la, lo), hex);
    }
    return {known, found: false};
  }
  async keys() {
    if (this._keys) return this._keys;
    let k = await this.ctx.storage.get("vapid");
    if (!k) {
      const kp = await crypto.subtle.generateKey({name: "ECDSA", namedCurve: "P-256"}, true, ["sign", "verify"]);
      const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
      const pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
      k = {jwk, pub};
      await this.ctx.storage.put("vapid", k);
    }
    const priv = await crypto.subtle.importKey("jwk", k.jwk, {name: "ECDSA", namedCurve: "P-256"}, false, ["sign"]);
    this._keys = {priv, pub: k.pub};
    return this._keys;
  }
  async sendPush(id, ttl) {
    const stored = this.row("SELECT sub FROM subs WHERE id=?", id);
    if (!stored) return {drop: true};
    let sub;
    try { sub = JSON.parse(stored.sub); } catch (error) { return {drop: true}; }
    if (!sub?.endpoint) return {drop: true};
    const endpoint = new URL(sub.endpoint), audience = endpoint.origin;
    if (!PUSH_HOSTS.some(host => endpoint.hostname === host || endpoint.hostname.endsWith("." + host))) return {drop: true};
    const k = await this.keys();
    const head = b64u(JSON.stringify({typ: "JWT", alg: "ES256"}));
    const body = b64u(JSON.stringify({aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://cotoleti.app/"}));
    const sig = await crypto.subtle.sign({name: "ECDSA", hash: "SHA-256"}, k.priv, new TextEncoder().encode(head + "." + body));
    if(!this.row("SELECT 1 AS x FROM subs WHERE id=? AND sub=?",id,stored.sub))return {drop:true};
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 5000);
    try {
      const response = await fetch(sub.endpoint, {method: "POST", redirect: "manual", signal: ctl.signal,
        headers: {Authorization: `vapid t=${head}.${body}.${b64u(sig)}, k=${k.pub}`, TTL: String(ttl), Urgency: "high", "Content-Length": "0"}});
      if (response.ok) return {sent: true};
      if (response.status === 404 || response.status === 410) {
        this.sql.exec("DELETE FROM subs WHERE id=? AND sub=?", id, stored.sub);
        return {drop: true};
      }
      if (response.status === 429 || response.status >= 500) return {delay: retryDelay(response.headers.get("Retry-After"), Date.now())};
      return {drop: true};
    } catch (error) { return {}; }
    finally { clearTimeout(timer); }
  }
  awardEdition(event, id, type, now) {
    const read = () => this.row("SELECT no FROM edcatch WHERE ev=? AND id=?", event.id, id);
    let award = read();
    if (!award) {
      const no = ((this.row("SELECT MAX(no) AS m FROM edcatch WHERE ev=?", event.id) || {}).m || 0) + 1;
      this.sql.exec("INSERT OR IGNORE INTO edcatch(ev, id, no, type, t) VALUES(?, ?, ?, ?, ?)", event.id, id, no, type, now);
      award = read();
    }
    return award ? {id: event.id, n: event.n, no: award.no} : null;
  }
  notify(id, title, body, url = "./", force = false, expires = Date.now() + 15 * 60e3, source = null) {
    if(source&&!this.row("SELECT 1 AS x FROM ids WHERE id=?",source))return false;
    if (!force && !this.rate("ntf:" + id, 4, 86400e3)) { this.bump("ntf_cap"); return false; }
    const now = Date.now();
    if (expires <= now) return false;
    // 🌙 tichý čas 22:00–7:00: len to, o čo si hráč sám požiadal (sledovaný let, prelet stanice)
    if (!force && !this._noQuiet && !/^\.\/#(let=|vesmir)/.test(url)) {
      const h = +new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Bratislava", hour: "2-digit", hourCycle: "h23"}).format(now);
      if (h >= 22 || h < 7) { this.bump("ntf_quiet"); return false; }
    }
    if (this.row("SELECT lang FROM subs WHERE id=?", id)?.lang === "cs") { title = pushCs(title); body = pushCs(body); }
    this.sql.exec("INSERT INTO queue(id, title, body, url, created, expires, next, source) VALUES(?, ?, ?, ?, ?, ?, ?, ?)", id, title, body, url, now, expires, now,source);
    return true;
  }
  async kick() {
    const now = Date.now();
    const push = this.row("SELECT MIN(next) AS at FROM queue WHERE sent=0 AND expires>?", now)?.at;
    const radar = this.radarWanted(now) ? this.radarNextAt() : null;
    const due = Math.min(push ?? Infinity, radar ?? Infinity);
    if (!Number.isFinite(due)) return;
    const when = Math.max(now + 200, due), alarm = await this.ctx.storage.getAlarm();
    if (!alarm || alarm <= now || alarm > when) { await this.ctx.storage.setAlarm(when); this._alarmAt = when; }
    else this._alarmAt = alarm;
  }
  updatePushTrack(item, state) {
    if (item.url?.startsWith("./#let=")) this.sql.exec("UPDATE tracks SET notified=? WHERE id=? AND cs=? AND notified=2",
      state, item.id, cleanCs(item.url.slice("./#let=".length)));
  }
  async alarm() {
    try { await this.radarTick(); } catch (e) {}
    try {
      const now = Date.now();
      const expired = this.sql.exec("SELECT id, url FROM queue WHERE sent=0 AND expires<=?", now).toArray();
      for (const item of expired) this.updatePushTrack(item, 3);
      this.sql.exec("DELETE FROM queue WHERE expires<=?", now);
      const rows = this.sql.exec("SELECT * FROM queue WHERE sent=0 AND next<=? ORDER BY next, qid LIMIT 40", now).toArray();
      // Jedno prebudenie na hráča. Každá správa zostáva samostatnou položkou pre service worker.
      const grouped = new Map();
      for (const row of rows) {
        if (!grouped.has(row.id)) grouped.set(row.id, []);
        grouped.get(row.id).push(row);
      }
      await Promise.all([...grouped.entries()].map(async ([id, items]) => {
        for (const item of items) this.sql.exec("UPDATE queue SET sending=1 WHERE qid=?", item.qid);
        const latest = items.at(-1);
        this.sql.exec("INSERT INTO msgs(id, title, body, url, t, source) VALUES(?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET title=excluded.title, body=excluded.body, url=excluded.url, t=excluded.t, source=excluded.source WHERE excluded.t>=msgs.t",
          id, latest.title, latest.body, latest.url, latest.created,latest.source??null);
        const ttl = Math.max(1, Math.min(900, Math.floor((Math.min(...items.map(item => item.expires)) - Date.now()) / 1000)));
        let result;
        try { result = await this.sendPush(id, ttl); } catch (error) { result = {}; }
        for (const item of items) {
          if (result?.sent) {
            this.sql.exec("UPDATE queue SET sent=1, sending=0 WHERE qid=?", item.qid);
            this.updatePushTrack(item, 1);
            this.bump("push_accepted");
            continue;
          }
          const attempts = item.attempts + 1;
          const next = Date.now() + Math.max(result?.delay || 0, Math.min(120e3, 5000 * 2 ** (attempts - 1)));
          if (result?.drop || attempts >= 6 || next >= item.expires) {
            this.sql.exec("DELETE FROM queue WHERE qid=?", item.qid);
            this.updatePushTrack(item, 3);
            this.bump("push_drop");
          } else {
            this.sql.exec("UPDATE queue SET attempts=?, next=?, sending=0 WHERE qid=?", attempts, next, item.qid);
            this.bump("push_retry");
          }
        }
      }));
    } finally { await this.kick(); }
  }
  async cron() {
    if (this._cronRun) return this._cronRun;
    this.setMeta("cronStart", Date.now());
    this._cronRun = (async () => {
      try {
        await this.runCron();
        await this.kick();
        this.setMeta("cron", Date.now());
        this.setMeta("cronError", "");
      } catch (error) {
        this.setMeta("cronError", String(Date.now()));
        this.bump("cron_fail");
        await this.kick().catch(() => {});
        throw error;
      }
    })().finally(() => { this._cronRun = null; });
    return this._cronRun;
  }
  async runCron() {
    const d = this.day(), now = Date.now();
    this.sql.exec("DELETE FROM queue WHERE sent=1 AND expires<=?", now);
    // Radar sa obnovuje len pri otvorení alebo pri hernom dopyte.
    if (this.getMeta("cleanH") !== String(Math.floor(now / 3600e3))) {
      try { this.closeWeek(now); } catch (e) { this.bump("wkres_fail"); }
      this.cleanup(d, now); this.setMeta("cleanH", Math.floor(now / 3600e3));
      try { this.archiveDays(now); } catch (e) { this.bump("archive_fail"); }
      const S = {}; for (const r of this.sql.exec("SELECT k, n FROM sig WHERE day=?", d).toArray()) S[r.k] = r.n;
      const lim = {"401admin": 3, mint_block: 30, teleport: 200, vpn: 300, xclaim_bad: 50, "429:sky": 2000, "429:post": 1000, "429:wave": 300};
      for (const [k, n] of Object.entries(lim)) if ((S[k] || 0) >= n) await this.alert(k, `signál ${k}: ${S[k]}× dnes`);
    }
    try { await this.newTypeAlert(now); } catch (e) { this.bump("nt_fail"); }
    // 🎅 Santa vzlietol (24.12. 15:00 SEČ = 14:00 UTC)
    const dt = new Date(now);
    const F = this.flags();
    if (F.santaPush && dt.getUTCMonth() === 11 && dt.getUTCDate() === 24 && dt.getUTCHours() >= 14 && this.getMeta("santa") !== String(dt.getUTCFullYear())) {
      this.setMeta("santa", dt.getUTCFullYear());
      for (const s of this.sql.exec("SELECT id FROM subs").toArray()) this.notify(s.id, "🎅 Santa práve vzlietol!", "Do 22:00 preletí aj nad vašou strechou. Zavolaj deti k oknu.", "./#santa");
    }
    // 🌊 nedeľná spoločná vlna o 18:00 slovenského času
    const skH = Number(new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Bratislava", hour: "2-digit", hour12: false}).format(dt)), skD = new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Bratislava", weekday: "short"}).format(dt);
    if (F.sunWave && skD === "Sun" && skH === 17 && dt.getUTCMinutes() >= 55 && this.getMeta("sunwave") !== d) {
      this.setMeta("sunwave", d);
      for (const s of this.sql.exec("SELECT id FROM subs WHERE moment=1").toArray()) this.notify(s.id, "🌊 O 5 minút mávame všetci", "Nedeľná vlna o 18:00. Pomôž svojmu kraju vyhrať.", "./");
    }
    // 📊 nedeľa 19:00: týždenný súhrn pre hráča (len kto tento týždeň mával a súhrn nevypol)
    if (skD === "Sun" && skH === 19 && this.getMeta("plweek") !== d) {
      this.setMeta("plweek", d);
      try { this.weekPush(now); } catch (e) { this.bump("week_push_fail"); }
    }
    // 📣 od 8:00 (najneskôr do 11:00) výsledky včerajška, v pondelok celého týždňa
    if (skH >= 8 && skH < 11 && this.getMeta("ampush") !== d) {
      this.setMeta("ampush", d);
      try { this.morningPush(now); } catch (e) { this.bump("am_push_fail"); }
    }
    if (skH >= 9 && skH <= 20 && this.getMeta("ovH") !== d + ":" + skH) {
      this.setMeta("ovH", d + ":" + skH);
      try { this.overtakePush(now); } catch (e) { this.bump("ov_push_fail"); }
    }
    // 📅 ráno (od 9:00) v deň edície „Bol som pri tom“ – raz za edíciu; 19. 12. pripomienka Santovho letu
    if (F.edPush && skH >= 9 && skH <= 20) {
      const ev = EVENTS.find(e => now >= Date.parse(e.from) && now < Date.parse(e.to));
      if (ev && this.getMeta("edpush") !== ev.id) {
        this.setMeta("edpush", ev.id);
        const name = ev.n.replace(/ \d{4}$/, ""), last = ev.id.startsWith("silvester") ? "Platí len do polnoci." : "Platí len dnes.";
        const body = ev.id.startsWith("novyrok") ? "Začína Ročník " + d.slice(0, 4) + " a všetci idú od nuly. Zamávaj a získaj prvú pečiatku aj číslovanú kartičku." : ev.id.startsWith("vianoce") ? "Zamávaj lietadlu a môžeš získať číslovanú kartičku. O 15:00 vzlieta Santa 🎅" : "Zamávaj lietadlu a môžeš získať číslovanú kartičku. " + last;
        for (const s of this.sql.exec("SELECT id FROM subs").toArray()) this.notify(s.id, "📅 Dnes edícia " + name, body, "./");
      }
      const md = new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/Bratislava", month: "2-digit", day: "2-digit"}).format(dt);
      if (md === "12-19" && skH >= 10 && this.getMeta("santasoon") !== String(dt.getUTCFullYear())) {
        this.setMeta("santasoon", dt.getUTCFullYear());
        for (const s of this.sql.exec("SELECT id FROM subs").toArray()) this.notify(s.id, "🎅 O 5 dní letí Santa", "Pozri, kedy preletí nad tvojím mestom, a pošli to rodine.", "./");
      }
    }
    // 🔥 séria v ohrození: séria z appky (≥ 3 dni), včera mával, dnes ešte nie – hodinu pred jeho obvyklým časom mávania (8–20 h), inak o 19:00
    if (skH >= 8 && skH <= 20 && this.getMeta("streakH") !== d + ":" + skH) {
      this.setMeta("streakH", d + ":" + skH);
      const y = this.day(now - 86400e3);
      const cand = this.sql.exec("SELECT s.id, k.n FROM subs s JOIN streaks k ON k.id = s.id WHERE COALESCE(s.streak, 1) = 1 AND k.day = ? AND k.n >= 3 LIMIT 3000", y).toArray();
      for (const c of cand) {
        if (this.getMeta("sp:" + c.id) === d) continue;
        const hrs = this.sql.exec("SELECT t FROM wavelog WHERE id=? AND t > ? ORDER BY t DESC LIMIT 14", c.id, now - 7 * 86400e3).toArray().map(r => Number(new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Bratislava", hour: "2-digit", hour12: false}).format(new Date(r.t)))).sort((a, b) => a - b);
        const usual = hrs.length ? hrs[Math.floor(hrs.length / 2)] : 20, at = Math.max(8, Math.min(20, usual - 1));
        if (skH !== at && !(skH === 20 && at < 20)) continue;
        if (this.row("SELECT 1 AS x FROM wavelog WHERE id=? AND day=?", c.id, d)) { this.setMeta("sp:" + c.id, d); continue; }
        this.setMeta("sp:" + c.id, d);
        this.notify(c.id, "🔥 " + c.n + " dní v rade", "Dnes ešte chýba jedno 👋 – pozri hore, lietadlá letia.", "./");
      }
    }
    // 🏛️ 3 dni pred koncom mesiaca: druhému v meste pošli, o koľko ho vedie prvý
    const dim = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
    if (dim - +d.slice(8, 10) === 3 && skH === 18 && this.getMeta("mayor3") !== d) {
      this.setMeta("mayor3", d);
      for (const t of this.sql.exec("SELECT DISTINCT town FROM mayorm WHERE m=? LIMIT 2000", d.slice(0, 7)).toArray()) {
        const top = this.sql.exec("SELECT m.id, m.n, x.nick FROM mayorm m LEFT JOIN nicks x ON x.id = m.id WHERE m.m=? AND m.town=? ORDER BY m.n DESC LIMIT 2", d.slice(0, 7), t.town).toArray();
        if (top.length === 2 && this.row("SELECT 1 AS x FROM subs WHERE id=?", top[1].id)) this.notify(top[1].id, "🏛️ Do konca mesiaca 3 dni", (top[0].nick || "Spotter") + " ťa v meste " + t.town + " vedie o " + (top[0].n - top[1].n + 1) + " 👋", "./", false, undefined, top[0].id);
      }
    }
    // 👯 predbehol ťa kamarát (raz za hodinu, len s upozorneniami)
    if (this.getMeta("frOver") !== String(Math.floor(now / 3600e3)) && skH >= 9 && skH <= 21) {
      this.setMeta("frOver", String(Math.floor(now / 3600e3)));
      const wk0 = this.day(now - ((new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7) * 86400e3);
      const cnt = pd => (this.row("SELECT COUNT(*) AS c FROM wavelog WHERE pid=? AND day>=? AND lg=1", pd, wk0) || {c: 0}).c;
      for (const s2 of this.sql.exec("SELECT id FROM subs LIMIT 500").toArray()) {
        const pd = await this.pid(s2.id), fr = this.sql.exec("SELECT b FROM friends WHERE a=? LIMIT 30", pd).toArray();
        if (!fr.length) continue;
        const mine = cnt(pd), ahead = fr.filter(f => cnt(f.b) > mine).map(f => f.b), key = "fo:" + pd, was = JSON.parse(this.getMeta(key) || "[]");
        const nw = ahead.filter(x => !was.includes(x)); this.setMeta(key, JSON.stringify(ahead));
        if (nw.length && was.length + nw.length > 0 && this.getMeta(key + ":wk") === wk0) {
          const wid = (this.row("SELECT id FROM wavelog WHERE pid=? LIMIT 1", nw[0]) || {}).id, nk = wid ? this.row("SELECT nick FROM nicks WHERE id=?", wid) : null;
          this.notify(s2.id, "👯 " + ((nk && nk.nick) || "Kamarát") + " ťa predbehol(a)", "V lige kamarátov ti chýba " + (cnt(nw[0]) - mine + 1) + " 👋", "./", false, undefined, wid||null);
        }
        this.setMeta(key + ":wk", wk0);
      }
    }
    // 🛰️ pripomienky preletov (vypočítané v appke)
    for (const r of this.sql.exec("SELECT id, at, title, body FROM reminders WHERE at <= ? LIMIT 2000", now).toArray()) {
      this.sql.exec("DELETE FROM reminders WHERE id=? AND at=?", r.id, r.at);
      if (now - r.at < 10 * 60e3) this.notify(r.id, r.title, r.body, "./#vesmir");
    }
    // týždenný súhrn v pondelok ráno
    const wk = this.week(), prev = this.week(now - 7 * 86400e3);
    if (dt.getUTCDay() === 1 && dt.getUTCHours() >= 7 && this.getMeta("weekly") !== prev) {
      if (Number(this.getMeta("weeklyRetry") || 0) <= now) {
        const r = this.weekly(prev);
        this.setMeta("weeklyData", JSON.stringify(r));
        if (await this.postWeekly(r)) this.setMeta("weekly", prev);
        else { this.setMeta("weeklyRetry", now + 15 * 60e3); this.bump("telegram_fail"); }
      }
    }
    // 1) spoločný moment
    const m = this.moment(d);
    if (!m.sent && now >= m.start && now < m.start + MOMENT_MS) {
      this.momentSend(d, m.start, "👆 Pozri hore. Teraz.", "Celé Slovensko sa práve pozerá na oblohu. Máš 3 minúty.");
    } else if (!m.sent && now >= m.start + MOMENT_MS) this.sql.exec("UPDATE moments SET sent=1 WHERE day=?", d);
    // 2) zlaté lietadlo dňa
    if (Math.floor(now / 60e3) % 5 === 0) { await this.pickGolden(d, now); await this.momentRare(d, now); }
    // 3) sledované lety
    this.sql.exec("DELETE FROM tracks WHERE t < ?", now - 36 * 3600e3);
    const css = this.sql.exec("SELECT cs, MIN(chk) AS c FROM tracks WHERE notified=0 GROUP BY cs ORDER BY c LIMIT 25").toArray().map(r => r.cs);
    for (const cs of css) this.sql.exec("UPDATE tracks SET chk=? WHERE cs=?", now, cs);
    const trackedSky = this.lastRadarSnapshot();
    const found = await Promise.all(css.map(async cs => {
      const cached = trackedSky && [...trackedSky.m.values()].find(a => cleanCs(a.flight) === cs
        && a.alt_baro !== "ground" && Date.now() - positionTime(a, trackedSky.t) <= SNAPSHOT_AGE);
      if (cached) return cached;
      const feed = await this.adsb("callsign/" + cs);
      return feed?.ac.find(a => a.alt_baro !== "ground") || null;
    }));
    for (let i = 0; i < css.length; i++) {
      const cs = css[i], ac = found[i];
      if (!ac) continue;
      for (const t of this.sql.exec("SELECT * FROM tracks WHERE cs=? AND notified=0", cs).toArray()) {
        if (ac.hex && t.hex !== ac.hex) this.sql.exec("UPDATE tracks SET hex=? WHERE id=? AND cs=?", ac.hex, t.id, cs);
        if (t.lat == null) continue;
        const a = approachMin(ac, t.lat, t.lon), who = t.label || cs;
        const soon = (a.t != null && a.t > 0 && a.t <= 12 && a.d <= 30) || a.now <= 25;
        if (soon) {
          const mins = a.t != null && a.t > 1 ? `o ~${Math.round(a.t)} min` : "práve teraz";
          const expires = now + Math.min(15, Math.max(3, (a.t || 0) + 2)) * 60e3;
          const queued = this.notify(t.id, `✈️ ${who} bude nad tebou ${mins}`, "Vybehni von a zamávaj. Ťukni a ukážeme ti, kam sa pozrieť.", "./#let=" + cs, false, expires);
          this.sql.exec("UPDATE tracks SET notified=? WHERE id=? AND cs=?", queued ? 2 : 3, t.id, cs);
        }
      }
    }
  }
  atlasLeaderboard(region, id) {
    // Preserve the existing single entry per public nickname. An authenticated player
    // sees their own points and position even if a legacy account uses the same name.
    const rows = this.sql.exec(`
      WITH scores AS (
        SELECT s.id, SUM(s.w) + 100 * SUM(s.seq = 1) AS sc, COUNT(*) AS n,
          CASE WHEN i.kid=1 OR COALESCE(NULLIF(x.nick,''), 'Spotter')='Spotter' THEN 'Spotter' ELSE x.nick END AS nick,
          CASE WHEN i.kid=1 OR COALESCE(NULLIF(x.nick,''), 'Spotter')='Spotter' THEN '#' || s.id
            ELSE ':' || COALESCE(NULLIF(x.lc,''), lower(x.nick)) END AS group_name
        FROM typeseq s
        LEFT JOIN nicks x ON x.id = s.id
        LEFT JOIN ids i ON i.id = s.id
        ${region ? "WHERE s.k=?" : ""}
        GROUP BY s.id
      ), representatives AS (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY group_name ORDER BY sc DESC, id) AS representative
        FROM scores
      ), ranked AS (
        SELECT id, sc, n, nick, RANK() OVER (ORDER BY sc DESC) AS rank,
          ROW_NUMBER() OVER (ORDER BY sc DESC, id) AS position
        FROM representatives WHERE representative=1
      ), own AS (
        SELECT s.*,
          1 + (SELECT COUNT(*) FROM ranked WHERE sc>s.sc) AS rank,
          1 + (SELECT COUNT(*) FROM ranked WHERE sc>s.sc OR (sc=s.sc AND id<s.id)) AS position,
          COALESCE((SELECT MIN(sc)-s.sc FROM ranked WHERE sc>s.sc), 0) AS gap,
          EXISTS(SELECT 1 FROM ranked WHERE sc=s.sc AND id<>s.id) AS tied
        FROM scores s WHERE s.id=?
      )
      SELECT r.id, r.sc, r.n, r.nick, r.rank, r.position, r.id=o.id AS me,
        r.position<=20 AS leader, ABS(r.position-o.position)<=2 AS nearby, o.gap, o.tied
      FROM ranked r LEFT JOIN own o ON 1=1
      WHERE r.position<=20 OR ABS(r.position-o.position)<=2
      UNION ALL
      SELECT o.id, o.sc, o.n, o.nick, o.rank, o.position, 1, 0, 1, o.gap, o.tied
      FROM own o WHERE NOT EXISTS(SELECT 1 FROM ranked WHERE id=o.id)
      ORDER BY position
    `, ...(region ? [region] : []), id).toArray();
    const publicRow = ({id, sc, n, nick, me, rank}) => ({sc, n, nick, ...this.adm(id), me: !!me, rank});
    const mine = rows.find(row => row.me);
    return {
      top: rows.filter(row => row.leader).map(publicRow),
      nearby: rows.filter(row => row.nearby).map(publicRow),
      me: mine ? {sc: mine.sc, n: mine.n, rank: mine.rank, gap: mine.gap, tied: !!mine.tied} : null
    };
  }

  accountRollout() {
    if (!this.env.ACCOUNT_FROM || !this.env.RESEND_API_KEY) return "off";
    if (this.env.ACCOUNT_ROLLOUT === "public") return "public";
    return this.env.ACCOUNT_ROLLOUT === "pilot" && this.env.ACCOUNT_PILOT_EMAILS ? "pilot" : "off";
  }
  // 📺 Prepojenie tabletu (Okno do neba): tablet len číta zoznam kartičiek hlavného zariadenia, nič nezapisuje do jeho účtu.
  pairMirror(id, b) {
    const types = (Array.isArray(b.types) ? b.types : []).map(String).filter(t => /^[A-Za-z0-9-]{2,24}$/.test(t)).slice(0, 1500);
    const nick = this.isKid(id) ? "" : cleanName(String(b.nick || ""), 24);
    const n = Math.max(0, Math.min(1e6, Math.round(num(b.n, types.length))));
    this.sql.exec("INSERT OR REPLACE INTO pair_mirror(id, nick, types, n, t) VALUES(?, ?, ?, ?, ?)", id, nick, JSON.stringify(types), n, Date.now());
  }
  pairData(id) {
    const m = this.row("SELECT nick, types, n, t FROM pair_mirror WHERE id=?", id);
    if (!m) return null;
    let types = []; try { types = JSON.parse(m.types); } catch (e) {}
    return {nick: m.nick || "", types, n: m.n || types.length, t: m.t};
  }
  async pairRequest(p, b, iph, now) {
    let id = cleanId(b.id);
    // tablet (len pozerá) nepotrebuje herný účet: identifikuje ho vlastný náhodný kľúč
    if (["/api/pair/req", "/api/pair/poll", "/api/pair/view", "/api/pair/leave"].includes(p)) {
      const key = String(b.key || "");
      if (!/^[A-Za-z0-9_-]{32,64}$/.test(key)) return json({error: "key"}, 400);
      if (!this.rate("pair-ip:" + iph, 3000, 3600e3)) return json({error: "rate"}, 429);
      id = "pv:" + (await this.accountDigest("pv:" + key)).slice(0, 32);
    }
    // tablet si vypýta kód (QR), mobil ho potvrdí, tablet sa sám dozvie výsledok
    if (p === "/api/pair/req") {
      if (!this.rate("pair-req:" + id, 30, 3600e3) || !this.rate("pair-req-ip:" + iph, 60, 3600e3)) return json({error: "rate"}, 429);
      this.sql.exec("DELETE FROM pair_req WHERE expires<=? OR viewer=?", now, id);
      for (let i = 0; i < 5; i++) {
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0");
        const key = await this.accountDigest("pair:" + code);
        if (this.row("SELECT 1 AS x FROM pair_req WHERE code=?", key)) continue;
        this.sql.exec("INSERT INTO pair_req(code, viewer, owner, expires) VALUES(?, ?, NULL, ?)", key, id, now + 10 * 60e3);
        return json({code, exp: now + 10 * 60e3});
      }
      return json({error: "busy"}, 503);
    }
    if (p === "/api/pair/poll") {
      const r = this.row("SELECT code, owner, expires FROM pair_req WHERE viewer=?", id);
      if (r && r.owner) {
        this.sql.exec("DELETE FROM pair_req WHERE code=?", r.code);
        return json({state: "ok", ...(this.pairData(r.owner) || {nick: "", types: [], n: 0, t: now})});
      }
      if (!r || r.expires <= now) return json({state: "expired"});
      return json({state: "wait"});
    }
    if (p === "/api/pair/approve") {
      if (!this.rate("pair-ok:" + id, 10, 3600e3) || !this.rate("pair-ok-ip:" + iph, 20, 3600e3)) return json({error: "rate"}, 429);
      const code = String(b.code || "").replace(/\D/g, "");
      if (code.length !== 6) return json({error: "code"}, 400);
      const key = await this.accountDigest("pair:" + code);
      const r = this.row("SELECT viewer, owner, expires FROM pair_req WHERE code=?", key);
      if (!r || r.expires <= now || (r.owner && r.owner !== id)) return json({error: "code"}, 400);
      if (r.viewer === id) return json({error: "self"}, 400);
      this.pairMirror(id, b);
      this.sql.exec("INSERT OR REPLACE INTO pair_view(viewer, id, t) VALUES(?, ?, ?)", r.viewer, id, now);
      this.sql.exec("UPDATE pair_req SET owner=? WHERE code=?", id, key);
      return json({ok: true, viewers: (this.row("SELECT COUNT(*) AS c FROM pair_view WHERE id=?", id) || {c: 1}).c});
    }
    if (p === "/api/pair/view") {
      const v = this.row("SELECT id FROM pair_view WHERE viewer=?", id);
      const data = v && this.pairData(v.id);
      if (!data) { this.sql.exec("DELETE FROM pair_view WHERE viewer=?", id); return json({error: "gone"}, 404); }
      this.sql.exec("UPDATE pair_view SET t=? WHERE viewer=?", now, id);
      return json(data);
    }
    if (p === "/api/pair/sync") {
      const c = (this.row("SELECT COUNT(*) AS c FROM pair_view WHERE id=?", id) || {c: 0}).c;
      if (!c) { this.sql.exec("DELETE FROM pair_mirror WHERE id=?", id); return json({viewers: 0}); }
      if (!this.rate("pair-sync:" + id, 120, 3600e3)) return json({error: "rate"}, 429);
      this.pairMirror(id, b);
      return json({viewers: c});
    }
    if (p === "/api/pair/leave") { this.sql.exec("DELETE FROM pair_view WHERE viewer=?", id); this.sql.exec("DELETE FROM pair_req WHERE viewer=?", id); return json({ok: true}); }
    if (p === "/api/pair/off") {
      this.sql.exec("DELETE FROM pair_view WHERE id=?", id);
      this.sql.exec("DELETE FROM pair_req WHERE owner=?", id);
      this.sql.exec("DELETE FROM pair_mirror WHERE id=?", id);
      return json({ok: true});
    }
    return json({error: "route"}, 404);
  }
  async accountDigest(message) {
    return b64u(await crypto.subtle.sign("HMAC", await this.secret(), TEXT_ENCODER.encode(message)));
  }
  async sendAccountCode(email, code) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {Authorization: "Bearer " + this.env.RESEND_API_KEY, "Content-Type": "application/json"},
      body: JSON.stringify({
        from: this.env.ACCOUNT_FROM, to: [email], subject: "Prihlasovací kód do Čo to letí?",
        text: "Tvoj kód je " + code + ". Platí 10 minút a môžeš ho použiť iba raz. Ak si ho nevyžiadal(a), správu môžeš ignorovať."
      }),
      signal: AbortSignal.timeout(8000)
    });
    return response.ok;
  }
  async accountRequest(path, req, body, iph, now) {
    const rollout = this.accountRollout();
    if (path === "/api/account/status" && req.method === "GET") return json({rollout});
    if (rollout === "off") return json({error: "disabled"}, 503);
    if (req.method !== "POST") return json({error: "method"}, 405);
    const {id: rawId, tok, mode} = body;
    const id = cleanId(rawId);
    if (path === "/api/account/backup") {
      if (!await this.authed(id, tok)) return json({error: "auth"}, 401);
      const current = this.row("SELECT rev, backup FROM player_accounts WHERE id=?", id);
      if (!current || this.isKid(id)) return json({error: "unlinked"}, 403);
      if (body.rev !== current.rev) return json({error: "conflict"}, 409);
      const backup = accountBackup(body.backup);
      if (!backup) return json({error: "backup"}, 400);
      if (current.backup === backup) return json({rev: current.rev});
      if (!this.rate("acct-backup:" + id, 60, 3600e3)) return json({error: "rate"}, 429);
      this.sql.exec("UPDATE player_accounts SET backup=?, rev=rev+1 WHERE id=? AND rev=?", backup, id, current.rev);
      return json({rev: current.rev + 1});
    }

    if (!["link", "login"].includes(mode)) return json({error: "mode"}, 400);
    if (mode === "link" && (!await this.authed(id, tok) || this.isKid(id))) return json({error: "auth"}, 403);
    if (path === "/api/account/start") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({error: "email"}, 400);
      if (rollout === "pilot" && !String(this.env.ACCOUNT_PILOT_EMAILS).toLowerCase().split(/[\s,]+/).includes(email))
        return json({error: "pilot"}, 403);
      const emailKey = await this.accountDigest("acct-email:" + email);
      if (!this.rate("acct-send-ip:" + iph, 15, 3600e3) || !this.rate("acct-send-email:" + emailKey, 4, 3600e3))
        return json({error: "rate"}, 429);
      const challenge = b64u(crypto.getRandomValues(new Uint8Array(24)));
      const random = crypto.getRandomValues(new Uint32Array(1))[0];
      const code = String(random % 100_000_000).padStart(8, "0");
      const proof = await this.accountDigest("acct-code:" + challenge + ":" + code);
      if(mode==="link"&&!this.row("SELECT 1 AS x FROM ids WHERE id=? AND COALESCE(kid,0)=0",id))return json({error:"auth"},403);
      this.sql.exec("DELETE FROM account_codes WHERE expires<=? OR (email_key=? AND mode=? AND id=?)", now, emailKey, mode, mode === "link" ? id : "");
      this.sql.exec("INSERT INTO account_codes(challenge,email_key,id,mode,proof,expires) VALUES(?,?,?,?,?,?)",
        challenge, emailKey, mode === "link" ? id : "", mode, proof, now + ACCOUNT_CODE_MS);
      try {
        if (await this.sendAccountCode(email, code)) return json({challenge});
      } catch (e) {}
      this.sql.exec("DELETE FROM account_codes WHERE challenge=?", challenge);
      return json({error: "delivery"}, 503);
    }

    if (path !== "/api/account/finish") return json({error: "route"}, 404);
    const {challenge, code} = body;
    if (typeof challenge !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(challenge) || typeof code !== "string" || !/^\d{8}$/.test(code))
      return json({error: "code"}, 400);
    if (!this.rate("acct-verify-ip:" + iph, 45, 3600e3)) return json({error: "rate"}, 429);
    const proof = await this.accountDigest("acct-code:" + challenge + ":" + code);
    const pending = this.row("SELECT * FROM account_codes WHERE challenge=?", challenge);
    if (!pending || pending.expires <= Date.now() || pending.attempts >= 5 || pending.mode !== mode || (mode === "link" && pending.id !== id))
      return json({error: "code"}, 400);
    if (!sameStr(proof, pending.proof)) {
      this.sql.exec("UPDATE account_codes SET attempts=attempts+1 WHERE challenge=?", challenge);
      return json({error: "code"}, 400);
    }
    const existing = this.row("SELECT a.id, a.backup, a.rev FROM player_accounts a JOIN ids i ON a.id=i.id WHERE a.email_key=? AND i.kid=0", pending.email_key);
    if (mode === "link") {
      const backup = accountBackup(body.backup);
      if (!backup) return json({error: "backup"}, 400);
      if (existing && existing.id !== id) return json({error: "already_linked"}, 409);
      const linked = this.row("SELECT email_key, rev FROM player_accounts WHERE id=?", id);
      if (linked && linked.email_key !== pending.email_key) return json({error: "already_linked"}, 409);
      if (this.isKid(id) || !this.row("SELECT id FROM ids WHERE id=?", id)) return json({error: "auth"}, 403);
      if (linked) {
        this.sql.exec("DELETE FROM account_codes WHERE challenge=?", challenge);
        // A lost response can be retried without replacing the confirmed backup.
        return json({rev: linked.rev, restored: true});
      }
      this.sql.exec("INSERT INTO player_accounts(id,email_key,backup) VALUES(?,?,?)", id, pending.email_key, backup);
    }
    this.sql.exec("DELETE FROM account_codes WHERE challenge=?", challenge);
    if (mode === "link") return json({rev: 1});
    if (!existing) return json({error: "unlinked"}, 404);
    const accountId = existing.id, pid = await this.pid(accountId), token = await this.tok(accountId), fk = await this.fk(pid);
    if (this.isKid(accountId) || !this.row("SELECT id FROM player_accounts WHERE id=? AND email_key=?", accountId, pending.email_key))
      return json({error: "unlinked"}, 404);
    return json({id: accountId, tok: token, pid, fk, epoch: Number(this.getMeta("player_reset_epoch") || 0),
      rev: existing.rev, backup: JSON.parse(existing.backup)});
  }
  // ⏱️ záťaž objektu Sky: počet požiadaviek a čas odpovede po minútach (len v pamäti, bez údajov o hráčoch)
  loadNote(ms) {
    const m = Math.floor(Date.now() / 60e3), L = this._load || (this._load = []);
    let b = L[L.length - 1];
    if (!b || b.m !== m) { b = {m, n: 0, sum: 0, max: 0, slow: 0}; L.push(b); if (L.length > 6) L.shift(); }
    b.n++; b.sum += ms; if (ms > b.max) b.max = ms; if (ms > 1000) b.slow++;
  }
  loadReport() {
    const m = Math.floor(Date.now() / 60e3), L = (this._load || []).filter(b => b.m < m && b.m >= m - 5);
    const n = L.reduce((a, b) => a + b.n, 0);
    return {minutes: L.length, perMin: L.length ? Math.round(n / L.length) : 0, avgMs: n ? Math.round(L.reduce((a, b) => a + b.sum, 0) / n) : 0,
      maxMs: L.reduce((a, b) => Math.max(a, b.max), 0), slowPerMin: L.length ? Math.round(L.reduce((a, b) => a + b.slow, 0) / L.length) : 0,
      inFlight: this._inFlight || 0};
  }
  async fetch(req) {
    const t0 = Date.now(), cron = new URL(req.url).pathname === "/cron";
    this._inFlight = (this._inFlight || 0) + 1;
    try { return await this.handle(req); }
    finally { this._inFlight--; if (!cron) this.loadNote(Date.now() - t0); }
  }
  async handle(req) {
    const u = new URL(req.url), d = this.day(), now = Date.now(), p = u.pathname;
    let _b = null;
    const body = async () => _b ||= objectJSON(await req.text()) || {};
    const ip = req.headers.get("x-cc-ip") || "", country = req.headers.get("x-cc-country") || "", ipLat = num(req.headers.get("x-cc-lat")), ipLon = num(req.headers.get("x-cc-lon"));
    const iph = await this.iph(ip);
    const ipFar = (la, lo) => ipLat != null && la != null && distKm(la, lo, ipLat, ipLon) > 650;
    if (p.startsWith("/api/account/")) return this.accountRequest(p, req, await body(), iph, now);
    if (p === "/api/hello" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id);
      if (id.length < 16) return json({error: "bad"}, 400);
      const epoch=Number(this.getMeta("player_reset_epoch")||0);
      if (Number(b.epoch||0)!==epoch) return json({error:"reset",epoch},409);
      const ex = this.row("SELECT ep FROM ids WHERE id=?", id);
      if (!ex) {
        if (this.row("SELECT key FROM revoked_devices WHERE key=?", await this.revokedKey(id))) return json({error: "moved"}, 401);
        // starší používateľ s platným tokenom (z čias pred tabuľkou ids) – zaregistrovať bez limitu
        const legacy = epoch === 0 && !!b.tok && sameStr(await this.tokE(id, 0), b.tok);
        // limit nových zariadení na IP je vysoký: iCloud Private Relay a mobilní operátori zdieľajú IP medzi tisíckami ľudí
        // zdieľané IP (operátori, iCloud Private Relay) majú tisíce ľudí – brzdíme len nárazy, nie denný počet
        if (!legacy && (!this.rate("mintm:" + iph, 20, 60e3) || !this.rate("mint:" + iph, 5000, 86400e3))) { this.bump("mint_block"); return json({error: "rate"}, 429); }
        // Give each account created after a reset a fresh signing epoch.
        // Existing rows keep their epoch, so deploying this does not rotate active tokens.
        const [high, low] = epoch > 0 ? crypto.getRandomValues(new Uint32Array(2)) : [0, 0];
        const signingEpoch = epoch > 0 ? ((high & 0x000fffff) * 2 ** 32 + low + 1) : 0;
        this.sql.exec("INSERT INTO ids(id, t, iph, ep) VALUES(?, ?, '', ?)", id, now, signingEpoch);
        // pozvanie sa ráta len pri skutočne novom zariadení
        if (!legacy && /^[A-Za-z0-9]{16}$/.test(b.r || "") && this.row("SELECT 1 AS x FROM ids WHERE pid=? AND COALESCE(kid,0)=0",b.r) && this.rate("ref:" + iph, 3, 86400e3)) this.refJoin(id, b.r, now), this.sql.exec("INSERT INTO refs(pid, n) VALUES(?, 1) ON CONFLICT(pid) DO UPDATE SET n = n + 1", b.r);
      } else if (ex.ep && !sameStr(await this.tokE(id, ex.ep), b.tok || "")) {
        // účet bol prenesený na iné zariadenie – staré zariadenie už token nedostane
        return json({error: "moved"}, 401);
      }
      const pd = await this.pid(id);
      this.sql.exec("UPDATE ids SET pid=? WHERE id=? AND pid IS NULL", pd, id);
      // detský režim sa z appky dá pri každom prihlásení len ZAPNÚŤ (vypnutie ide cez /api/kid)
      const wasKid = this.isKid(id), kid = wasKid || b.kid === 1;
      if (kid && !wasKid) this.enableKidMode(id, pd);
      const saved = kid ? null : this.row("SELECT nick, edited FROM nicks WHERE id=?", id);
      const tok=await this.tok(id), fk=await this.fk(pd);
      if(!this.row("SELECT 1 AS x FROM ids WHERE id=?",id))return json({error:"moved"},401);
      return json({tok, pid: pd, fk, epoch,
        nickname: {name: saved?.nick || "", managed: !!saved?.edited, kid}});
    }
    if (p === "/api/ev" && req.method === "POST") {
      // PM-02: anonymný lievik – len názov kroku a deň, bez ID a IP v databáze
      const evb = await body(), step = String(evb.step || "");
      // + denné počítadlá používania (u:…) – rovnako bez ID a IP; „active“ nesie platformu, spôsob spustenia a verziu
      const steps = EV_STEPS.has(step) ? [step] : USE_STEPS.has(step) ? [step] : [];
      if (step === "u:active") {
        if (["ios", "android", "other"].includes(evb.p)) steps.push("p:" + evb.p);
        if (["pwa", "web"].includes(evb.m)) steps.push("m:" + evb.m);
        if (/^\d{1,4}$/.test(String(evb.v || ""))) steps.push("v:" + evb.v);
        if (["sk", "cs"].includes(evb.l)) steps.push("l:" + evb.l);
      }
      // v228: rýchlosť spustenia appky a prvého radaru – len pásmo (do 1/2/4/8 s alebo viac), nič iné
      if (step === "u:radar_ready") {
        if (["1", "2", "4", "8", "9"].includes(String(evb.b))) steps.push("s:" + evb.b);
        if (["1", "2", "4", "8", "9"].includes(String(evb.r))) steps.push("r:" + evb.r);
      }
      if (steps.length && this.rate("ev:" + iph, 120, 3600e3))
        for (const s of steps) this.sql.exec("INSERT INTO funnel(day, step, n) VALUES(?, ?, 1) ON CONFLICT(day, step) DO UPDATE SET n = n + 1", d, s);
      return json({ok: true});
    }
    if (p === "/api/err" && req.method === "POST") {
      const eb = await body(), message = eb.m, ev = String(eb.v || "");
      if (typeof message !== "string" || !message || !this.rate("err:" + iph, 20, 3600e3)) return json({ok: true});
      let kind = "runtime";
      if (/^hello\b/i.test(message)) kind = "hello";
      if (/^wave fail\b/i.test(message)) kind = "wave";
      // v226: krátky kód príčiny (sieť alebo stav servera) – bez voľného textu
      const hc = message.match(/^(hello|wave fail) (net|\d{3}(?:\/[a-z_?]{1,16})?)(?: h(net|\d{3}(?:\/[a-z_?]{1,16})?))?$/i);
      if (hc) kind += " " + hc[2].toLowerCase() + (hc[3] ? " h" + hc[3].toLowerCase() : "");
      if (/^quota\b/i.test(message)) kind = "storage";
      // QA-05: pád appky – len názov nášho skriptu a riadok (žiadny voľný text ani údaje hráča)
      const rt = message.match(/^runtime ([a-z]{2,12})\.js:(\d{1,5})$/);
      if (rt && APP_SCRIPTS.has(rt[1])) kind = "runtime:" + rt[1] + ".js:" + rt[2];
      // tichá chyba v dôležitej ceste: len známa oblasť a voliteľne náš skript + riadok
      const sf = message.match(/^soft (radar|save|catch|wave|sync|hook)(?: ([a-z]{2,12})\.js:(\d{1,5}))?$/);
      if (sf) kind = "soft:" + sf[1] + (sf[2] && APP_SCRIPTS.has(sf[2]) ? " " + sf[2] + ".js:" + sf[3] : "");
      // v173: verzia appky pri chybe (verzie pred v173 ju neposielajú) – vidno, či chyba patrí starej verzii
      if (/^\d{3}$/.test(ev)) kind += " · v" + ev;
      this.sql.exec("INSERT INTO errs(day, msg, n) VALUES(?, ?, 1) ON CONFLICT(day, msg) DO UPDATE SET n = n + 1", d, kind);
      return json({ok: true});
    }
    if (p === "/api/xclaim" && req.method === "POST") return json({error: "update"}, 409);
    if ((p === "/api/xprepare" || p === "/api/xfinish") && req.method === "POST") {
      if (!this.rate("xclaim:" + iph, 60, 3600e3)) return json({error: "rate"}, 429);
      const b = await body(), code = String(b.code || "").toUpperCase();
      const claim = String(b.claim || "");
      if (!/^[0-9A-Z]{8}$/.test(code) || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(claim))
        return json({error: "code"}, 404);
      const transfer = this.row("SELECT id, data, t FROM xfer WHERE code=?", code);
      const live = transfer && now - transfer.t <= 10 * 60e3;
      if (p === "/api/xprepare") {
        if (!live) return json({error: "code"}, 404);
        const ticket = await this.revokedKey("xfer:" + code + ":" + transfer.id + ":" + transfer.t, claim);
        return json({id: transfer.id, data: transfer.data, ticket});
      }
      const id = cleanId(b.id), ticket = typeof b.ticket === "string" ? b.ticket : "";
      if (!id || !/^[A-Za-z0-9_-]{43}$/.test(ticket)) return json({error: "code"}, 404);
      const proof = await this.revokedKey("xfer-finish:" + code + ":" + id, claim + ":" + ticket);
      const valid = live && transfer.id === id &&
        sameStr(await this.revokedKey("xfer:" + code + ":" + id + ":" + transfer.t, claim), ticket);
      const finish = () => {
        const current = this.row("SELECT ep FROM ids WHERE id=?", id);
        if (!current) return null;
        const ep = current.ep || 0;
        const receipt = this.row("SELECT id, proof, ep, t FROM xfer_receipts WHERE code=?", code);
        if (receipt) {
          return receipt.id === id && receipt.ep === ep && now - receipt.t <= 86400e3 &&
            sameStr(receipt.proof, proof) ? {ep} : null;
        }
        if (!valid || !this.row("SELECT 1 AS x FROM xfer WHERE code=? AND id=? AND t=?", code, id, transfer.t)) return null;
        const next = ep + 1;
        this.sql.exec("UPDATE ids SET ep=? WHERE id=?", next, id);
        for (const table of ["subs", "msgs", "queue"]) this.sql.exec(`DELETE FROM ${table} WHERE id=?`, id);
        this.sql.exec("INSERT INTO xfer_receipts(code, id, proof, ep, t) VALUES(?, ?, ?, ?, ?)", code, id, proof, next, now);
        this.sql.exec("DELETE FROM xfer WHERE code=?", code);
        return {ep: next};
      };
      const result = this.ctx.storage.transactionSync ? this.ctx.storage.transactionSync(finish) : finish();
      if (!result) return json({error: "code"}, 404);
      const pd = await this.pid(id);
      return json({id, tok: await this.tokE(id, result.ep), pid: pd, fk: await this.fk(pd),
        epoch: Number(this.getMeta("player_reset_epoch") || 0)});
    }
    const OPEN = ["/api/sky", "/api/msg", "/api/admin", "/api/stats", "/api/live", "/api/pair/req", "/api/pair/poll", "/api/pair/view", "/api/pair/leave"]; // /api/stats overuje ADMIN_KEY samostatne
    if (req.method === "POST" && p !== "/cron" && !OPEN.includes(p)) {
      if (!this.rate("post:" + iph, 1500, 60e3)) { this.bump("429:post"); return json({error: "rate"}, 429); }
      const b = await body();
      if (p !== "/api/forget" && !(await this.authed(cleanId(b.id), b.tok))) { this.bump("401"); return json({error: "auth"}, 401); }
    }
    if (p.startsWith("/api/pair/") && req.method === "POST") return this.pairRequest(p, await body(), iph, now);
    // parametre z tela (POST) alebo z adresy (staré verzie appky)
    const B = req.method === "POST" ? await body() : {};
    const qp = k => B[k] != null ? String(B[k]) : u.searchParams.get(k);
    if (p === "/cron") { await this.cron(); return json({ok: true}); }
    if (p === "/api/health") {
      const c = Number(this.getMeta("cron") || 0);
      const cronStart = Number(this.getMeta("cronStart") || c);
      const cronError = Number(this.getMeta("cronError") || 0);
      const queued = this.row("SELECT COUNT(*) AS n, MIN(created) AS oldest FROM queue WHERE sent=0 AND expires>?", now);
      const awaitingDisplay = this.row("SELECT COUNT(*) AS n FROM queue WHERE sent=1 AND expires>?", now).n;
      const delivery = Object.fromEntries(this.sql.exec("SELECT k, n FROM sig WHERE day=? AND k IN ('push_accepted', 'push_displayed', 'push_retry', 'push_drop')", d).toArray().map(row => [row.k, row.n]));
      const push = {queued: queued.n, oldestSec: queued.oldest == null ? null : Math.max(0, Math.floor((now - queued.oldest) / 1000)),
        awaitingDisplay, acceptedToday: delivery.push_accepted || 0, displayedToday: delivery.push_displayed || 0,
        retriesToday: delivery.push_retry || 0, droppedToday: delivery.push_drop || 0};
      const up = Number(this.getMeta("upstream") || 0);
      const sn = this.lastRadarSnapshot();
      const radar = {ageSec: sn ? Math.max(0, Math.floor((now - sn.t) / 1000)) : null, provider: sn?.provider || null,
        intervalSec: Math.round(this.radarInterval() / 1000), active: this.radarWanted(now),
        sources: this.radarSources().map(i => {
          const st = this.radarStatus(i);
          return {name: ADSB_NAMES[i], requestsToday: st.count, requestsThisWeek: st.weekCount, requestsThisMonth: st.monthCount, dailyLimit: this.radarLimit(i), weeklyLimit: i === 0 ? this.radarBudget(i).weekly : null, monthlyLimit: i === 0 ? this.radarBudget(i).monthly : null, estimatedBytesToday: st.dayBytes, estimatedBytesThisMonth: st.monthBytes, status: st.status || null, retryAt: st.until || null};
        })};
      return json({radar, load: this.loadReport(), ok: now - c < 5 * 60e3 && !cronError, cronStart, cronError: cronError || null, push, version: VERSION, relayPilot: this.relayEnabled() && this.flags().social !== "min", lastCron: c, behindMin: Math.round((now - c) / 60e3), upstreamMin: up ? Math.round((now - up) / 60e3) : null, active: (this.row("SELECT COUNT(*) AS c FROM pres WHERE t > ?", now - 3 * 60e3) || {c: 0}).c});
    }
    if (p === "/api/over") {
      // v239: živá obloha nad SR a ČR pre prvú obrazovku a stránku „Aké lietadlo letí nado mnou?“ (bez polohy návštevníka)
      if (!this.rate("ov:" + iph, 60, 60e3)) return json({error: "rate"}, 429);
      const idle = !this.radarWanted();
      this._radarWant = Date.now();
      const sn = await this.snapshot();
      if (idle || !(this._alarmAt > Date.now())) await this.kick();
      if (!sn || Date.now() - sn.t > RADAR_PREVIEW_AGE) return json({error: "stale"}, 503, {"Retry-After": "15"});
      const ac = [];
      for (const a of sn.m.values()) {
        if (a.dbFlags & 12 || a.alt_baro === "ground" || a.lat < 47.4 || a.lat > 51.3 || a.lon < 11.8 || a.lon > 22.9) continue;
        const alt = num(a.alt_geom) ?? num(a.alt_baro), meta = this._aircraftTypes?.get(cleanHex(a.hex));
        ac.push([Math.round(a.lat * 1e3) / 1e3, Math.round(a.lon * 1e3) / 1e3, Math.round(num(a.track) || 0), Math.round((num(a.gs) || 0) * 1.852),
          normalizeType(a.t) || meta?.type || "", String(a.flight || "").trim(), alt == null ? null : Math.round(alt * .3048 / 100) * 100]);
      }
      return json({t: sn.t, ac: ac.slice(0, 400)});
    }
    if (p === "/api/planes") {
      // 🛩️ lietadlá okolo hráča zo spoločnej snímky oblohy nad SR (formát ako adsb.lol) – jedna požiadavka na sieť pre všetkých
      const coordinates = radarCoordinates(qp("lat"), qp("lon"), qp("r"));
      if (!coordinates) return json({error: "far"}, 404);
      const {la, lo, r} = coordinates;
      if (!this.rate("pl:" + iph, 400, 60e3)) return json({error: "rate"}, 429);
      const wasIdle = !this.radarWanted();
      this._radarWant = Date.now();
      let sn = await this.snapshot();
      if (wasIdle || !(this._alarmAt > Date.now())) await this.kick();
      let age = sn ? Date.now() - sn.t : Infinity;
      // v226: záložná snímka – keď spoločná snímka zlyhala (limit zdroja), skús malý výrez okolo hráča
      if (age > this.radarLiveAge() && this.rate("plfb:" + iph, 6, 60e3)) {
        const local = await this.radarLocal(la, lo, r);
        if (local) { sn = local; age = Date.now() - local.t; }
      }
      if (age > RADAR_PREVIEW_AGE) return json({state: "unavailable", error: "stale"}, 503, {"Retry-After": "15"});
      // pri šetrení (snímka raz za 30–90 s) je snímka „živá“ o niečo dlhšie, appka polohu medzitým dopočíta
      const liveAge = this.radarLiveAge(), stale = age > liveAge, planeAge = Math.max(RADAR_PLANE_AGE, liveAge + 30e3);
      const km = r * 1.852, ac = [];
      // Lietadlo s polohou do 90 s: klient sám rozhodne (45 s mimo cestovnej výšky) a dopočíta ho.
      for (const a of sn.m.values()) if (distKm(la, lo, a.lat, a.lon) <= km && (stale || Date.now() - positionTime(a, sn.t) <= planeAge)) {
        const meta = this._aircraftTypes?.get(cleanHex(a.hex));
        ac.push(a.dbFlags & 12 ? privateAircraft(a)
          : !normalizeType(a.t) && meta?.type && meta.until > Date.now() ? {...a, t: meta.type} : a);
      }
      const body = {ac, now: sn.t, src: "sky", provider: sn.provider, state: stale ? "stale" : "live"};
      const timing = {"X-Snapshot-Age": String(Math.max(0, Math.round(age))), "X-Next-Snapshot": String(this.radarNextAt()), "X-Live-Age": String(liveAge)};
      // okrajová cache nesmie predĺžiť vek snímky: len mladá snímka a najviac do 25 s veku
      const ttl = age < 15e3 ? Math.max(1, Math.min(5, Math.floor((25e3 - age) / 1000))) : 0;
      return stale ? json(body, 503, {"Retry-After": "15", ...timing})
        : json(body, 200, {"Cache-Control": ttl ? "public, max-age=" + ttl : "no-store", ...timing});
    }
    if (p === "/api/radar-flight" && req.method === "GET") {
      const cs = qp("cs") || "";
      if (!/^[A-Z]{3}[0-9]{1,4}[A-Z]?$/.test(cs)) return json({error: "invalid flight"}, 400);
      if (!this.rate("radar-flight:" + iph, 18, 60e3)) return json({error: "rate"}, 429, {"Retry-After": "30"});
      const feed = await this.adsb("callsign/" + cs);
      return feed ? json({ac: feed.ac.filter(a => !(a.dbFlags & 12))})
        : json({error: "unavailable"}, 503, {"Retry-After": "15"});
    }
    if (p === "/api/heat") {
      // mapa mávania za tento a minulý mesiac – len štvorce s ≥ 5 hráčmi (k-anonymita)
      const m1 = d.slice(0, 7), m0 = new Date(new Date(d + "T12:00:00Z").setUTCDate(0)).toISOString().slice(0, 7);
      const c = this._heat; if (c && now - c.t < 600e3) return json(c.v);
      const cells = this.sql.exec("SELECT cell, COUNT(DISTINCT id) AS p FROM heatp WHERE m IN (?, ?) GROUP BY cell HAVING p >= 5 ORDER BY p DESC LIMIT 400", m1, m0).toArray().map(r => { const [a, o] = r.cell.split(","); return [Number(a), Number(o), r.p]; });
      this._heat = {t: now, v: {cells, k: 5}}; return json(this._heat.v);
    }
    if (p === "/api/specials") return json(JSON.parse(this.getMeta("specials") || '{"lv":{},"fi":[]}'));
    if (p === "/api/weekly") return json(JSON.parse(this.getMeta("weeklyData") || "null") || this.weekly(this.week()));
    if (p === "/api/tname") { const t = this.row("SELECT name FROM teams WHERE code=?", String(u.searchParams.get("c") || "").toUpperCase().slice(0, 6)); return json({name: t ? t.name : ""}); }
    if (p === "/api/stats") {
      { const g = this.adminGate(u, req, B && B.key, iph); if (g) return g; }
      const range = [7, 30, 90, 365].includes(Number(B && B.range)) ? Number(B.range) : 30;
      return json({...this.adminReport(now, range), mission: this.weeklyMission(now), missionGoal: Number(this.getMeta("mission_goal") || 0)});
    }
    if (p === "/api/live") {
      { const g = this.adminGate(u, req, B && B.key, iph); if (g) return g; }
      return json(this.liveReport(now));
    }
    if (p === "/api/year") {
      // 🇸🇰 súhrn roka – spoločný pre všetkých, cache 10 min
      const Y = /^20\d\d$/.test(qp("y") || "") ? qp("y") : d.slice(0, 4);
      if (!this._year || this._year.y !== Y || now - this._year.at > 600e3) {
        const tot = this.row("SELECT SUM(n) AS s, COUNT(*) AS c FROM totals WHERE day LIKE ?", Y + "%") || {};
        const rec = this.row("SELECT day, n FROM totals WHERE day LIKE ? ORDER BY n DESC LIMIT 1", Y + "%");
        const kr = this.sql.exec("SELECT substr(k, 3) AS k, n FROM yagg WHERE y=? AND k LIKE 'k:%' AND k <> 'k:XX' ORDER BY n DESC LIMIT 8", Y).toArray();
        const tw = this.sql.exec("SELECT substr(k, 3) AS town, n FROM yagg WHERE y=? AND k LIKE 't:%' ORDER BY n DESC LIMIT 5", Y).toArray();
        const pl = this.sql.exec("SELECT hex, call, type, dest, n FROM yplane WHERE y=? ORDER BY n DESC LIMIT 3", Y).toArray();
        const yS = Date.parse(Y + "-01-01T00:00:00Z"), yE = Date.parse((+Y + 1) + "-01-01T00:00:00Z");
        const users = (this.row("SELECT COUNT(*) AS c FROM ids WHERE t >= ? AND t < ?", yS, yE) || {c: 0}).c;
        const gold = (this.row("SELECT COUNT(*) AS c FROM golden WHERE day LIKE ? AND state=1", Y + "%") || {c: 0}).c;
        this._year = {y: Y, at: now, v: {y: Y, waves: tot.s || 0, days: tot.c || 0, record: rec || null, kraje: kr, towns: tw, planes: pl, users, gold}};
      }
      return json(this._year.v);
    }
    if (p === "/api/cardstat") {
      // 🇸🇰 koľko ľudí má kartičku a kto ju objavil prvý (len overené stretnutia)
      const ty = String(qp("type") || "").replace(/[^A-Z0-9]/gi, "").slice(0, 6).toUpperCase();
      if (!ty) return json({error: "bad"}, 400);
      const kk = /^[A-Z]{2}$/.test(qp("k") || "") && qp("k") !== "XX" ? qp("k") : "";
      const c = this.cstat || (this.cstat = new Map()), hit = c.get(ty + kk);
      if (hit && now - hit.t < 600e3) return json(hit.v);
      const own = (this.row("SELECT COUNT(*) AS c FROM typeseq WHERE type=?", ty) || {c: 0}).c;
      const pl = this._players && now - this._players.t < 3600e3 ? this._players.n : (this._players = {t: now, n: (this.row("SELECT COUNT(DISTINCT id) AS c FROM typeseq") || {c: 0}).c}).n;
      const f = this.row("SELECT s.id, s.k, s.town, s.t, x.nick, i.kid FROM typeseq s LEFT JOIN nicks x ON x.id = s.id LEFT JOIN ids i ON i.id = s.id WHERE s.type=? AND s.seq=1", ty);
      const v = {own, players: pl, first: f ? {nick: f.kid || !f.nick ? "Spotter" : f.nick, ...this.adm(f.id), town: f.town || "", t: f.t} : null};
      // 📍 lokálna vzácnosť: koľko hráčov z kraja ju má (až keď je v kraji aspoň 50 zberateľov – inak je to šum)
      if (kk) { const kp = this._kpl || (this._kpl = {}); if (!kp[kk] || now - kp[kk].t > 3600e3) kp[kk] = {t: now, n: (this.row("SELECT COUNT(DISTINCT id) AS c FROM typeseq WHERE k=?", kk) || {c: 0}).c};
        if (kp[kk].n >= 50) v.kraj = {k: kk, own: (this.row("SELECT COUNT(*) AS c FROM typeseq WHERE type=? AND k=?", ty, kk) || {c: 0}).c, players: kp[kk].n}; }
      if (c.size > 500) c.clear(); c.set(ty + kk, {t: now, v});
      return json(v);
    }
    if (p === "/api/atlasy") {
      const scope = qp("k") || "";
      const region = KRAJE.includes(scope) ? scope : "";
      const id = req.method === "POST" ? cleanId(B.id) : "";
      return json(this.atlasLeaderboard(region, id));
    }
    if (p === "/api/vapid") return json({key: (await this.keys()).pub});
    if (p === "/api/wave" && req.method === "POST") {
      const b = await body();
      const hex = cleanHex(b.hex), id = cleanId(b.id), la = num(b.lat), lo = num(b.lon);
      const emoji = EMO.includes(b.emoji) ? b.emoji : "👋";
      if (!hex || id.length < 8 || la == null || lo == null || Math.abs(la) > 90 || Math.abs(lo) > 180) return json({error: "bad"}, 400);
      // v231: denný limit hráča 400 (najaktívnejší hráč narážal na 150); appka pri ňom povie, že pokračovať môže zajtra
      if (!this.rate("wave:" + iph, 30000, 86400e3)) { this.bump("429:wave"); return json({error: "rate"}, 429); }
      if (!this.rate("wid:" + id, WAVE_DAY_LIMIT, 86400e3)) { this.bump("429:wave"); return json({error: "rate", why: "day", limit: WAVE_DAY_LIMIT}, 429); }
      // 🔥 séria z appky (pre pripomienku s číslom)
      const st = num(b.st, 0) | 0; if (st > 0 && st < 3650) this.sql.exec("INSERT INTO streaks(id, n, day) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET n=excluded.n, day=excluded.day", id, st, d);
      const vp = await this.verifyPlane(hex, la, lo);
      // žiadna sieť neodpovedala – nezapisovať, appka mávnutie o chvíľu zopakuje
      if (!vp.known && (num(b.try, 0) | 0) < 3) { this.bump("wave_retry"); return json({error: "busy"}, 503, {"Retry-After": "15"}); }
      // odložené mávnutie (bez signálu / výpadok): poloha lietadla v čase mávnutia z mobilu – ak sedí s dnešnou polohou a rýchlosťou
      const tw = num(b.t, 0), sp = b.pl && typeof b.pl === "object" ? b.pl : null;
      if (vp.found && !vp.ground && tw && now - tw > 60e3 && now - tw < 15 * 60e3 && sp && isFinite(sp.la) && isFinite(sp.lo) && vp.lat != null) {
        const moved = distKm(+sp.la, +sp.lo, vp.lat, vp.lon), maxKm = (now - tw) / 3600e3 * 1100 + 10;
        if (moved <= maxKm) { vp.km = distKm(la, lo, +sp.la, +sp.lo); if (isFinite(sp.alt) && sp.alt > 0) vp.alt = Math.min(50000, +sp.alt); vp.late = 1; }
      }
      if (vp.found && (vp.ground || vp.km > (Number(this.env.CHEAT_FAR_KM) || 130))) return json({error: "far"}, 422);
      const pdx = await this.pid(id);
      if(!this.row("SELECT 1 AS x FROM ids WHERE id=?",id))return json({error:"auth"},401);
      // do súťaží sa ráta len poloha zo Slovenska, ktorá sedí s IP adresou, a nie z VPN/serverov
      const asn = Number(req.headers.get("x-cc-asn") || 0);
      let fair = (country === "SK" || country === "CZ") && !ipFar(la, lo) && !DC_ASN.has(asn);
      if ((country === "SK" || country === "CZ") && DC_ASN.has(asn)) this.bump("vpn");
      // jedno mesto a kraj na účet a deň (nedá sa „cestovať“ po rebríčkoch)
      let dd = this.row("SELECT town, k, n, la, lo, pla, plo, pt FROM idday WHERE day=? AND id=?", d, id);
      if (b.gps !== true) fair = false;
      if (!dd && fair) { dd = {town: townOf(la, lo), k: krajOf(la, lo), n: 0, la, lo}; this.sql.exec("INSERT INTO idday(day, id, town, k, n, la, lo) VALUES(?, ?, ?, ?, 0, ?, ?)", d, id, dd.town, dd.k, la, lo); }
      // poloha je na deň zamknutá: ďalšie mávnutia sa rátajú len do 30 km od prvého (žiadne „teleportovanie“)
      // v173: hráč na cestách (auto, vlak) – ďalej od štartu sa ráta, ak od posledného mávnutia prešiel reálnou rýchlosťou (do 250 km/h)
      // mesto a kraj ostávajú z prvého mávnutia dňa, skok bez presunu je stále „teleport“
      const nearKm = Number(this.env.CHEAT_NEAR_KM) || 30;
      const nearStart = dd && dd.la != null ? distKm(la, lo, dd.la, dd.lo) <= nearKm : true;
      const nearTrip = !nearStart && fair && dd && dd.pt && dd.pla != null && now > dd.pt
        && distKm(la, lo, dd.pla, dd.plo) <= 5 + (now - dd.pt) / 3600e3 * 250;
      const near = nearStart || !!nearTrip;
      if (dd && !near) this.bump("teleport");
      if (nearTrip) this.bump("trip");
      if (dd && near && fair) this.sql.exec("UPDATE idday SET pla=?, plo=?, pt=? WHERE day=? AND id=?", la, lo, now, d, id);
      // do líg sa ráta max LEAGUE_DAY_LIMIT mávnutí na účet za deň a len overené lietadlo
      // ochrana ligy pred skriptami: účet mladší ako 10 min sa ráta len pri lietadle, ktoré appka naozaj ukazovala
      const acc = this.row("SELECT t FROM ids WHERE id=?", id), sb = this.seenBy && this.seenBy.get(id);
      const trusted = !acc || now - (acc.t || 0) > 600e3 || (sb && now - sb.t < 300e3 && sb.h.has(hex));
      const league = trusted && fair && dd && near && vp.known && vp.found && vp.km <= 60 && dd.n < LEAGUE_DAY_LIMIT && this.rate("lg:" + iph, 5000, 86400e3);
      // appka pri plnom dennom limite povie, že ďalšie mávnutia idú len do zbierky
      const lgCap = !league && trusted && fair && dd && near && vp.known && vp.found && vp.km <= 60 && dd.n >= LEAGUE_DAY_LIMIT ? LEAGUE_DAY_LIMIT : 0;
      const k = fair && dd ? dd.k : "XX";
      const kid = this.isKid(id), savedNick = kid ? null : this.row("SELECT nick, edited FROM nicks WHERE id=?", id);
      const nk = kid ? "" : savedNick?.edited ? savedNick.nick : this.nmOf(id, b.nick);
      // Starý klient môže priniesť prezývku v mávnutí. Výslovne uložené meno má prednosť.
      if (nk && !savedNick?.edited && lc(nk) !== "spotter") {
        this.sql.exec("INSERT INTO nicks(id, nick, lc) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET nick=excluded.nick, lc=excluded.lc WHERE nicks.nick IS NOT excluded.nick", id, nk, lc(nk));
        this.sql.exec("DELETE FROM hidden WHERE id=?", id);
      }
      // zápis prvý (atomicky) – dve rýchle mávnutia sa nezapočítajú dvakrát
      this.sql.exec("INSERT OR IGNORE INTO wavelog(day, hex, id, t, k, pid, lg) VALUES(?, ?, ?, ?, ?, ?, ?)", d, hex, id, now, k, pdx, league ? 1 : 0);
      const seen = !(this.row("SELECT changes() AS c") || {c: 0}).c;
      // dnes už mávnuté, ale ešte nie ulovené (napr. predtým nízko nad obzorom) → úlovok sa smie overiť teraz
      const previousCatch = this.row("SELECT type FROM catches WHERE id=? AND hex=?", id, hex);
      const fresh = !seen || !previousCatch || (!previousCatch.type && !!vp.type);
      let golden = false;
      // ✈️ úlovok overený serverom (lietadlo sme našli v sieti a je blízko)
      // výška nad obzorom počíta server – úlovok do súťaží len ≥ 8° (2° rezerva na oneskorenie dát)
      // v170: blízke lietadlo (štart/pristátie pri letisku) – v appke od 5° do 10 km, server s rezervou od 3° do 12 km
      const sel = vp.found ? elevDeg(vp.km, vp.alt) : null, ty = vp.type || "";
      const elOk = sel == null || sel >= 8 || (sel >= 3 && vp.km <= 12);
      const cok = fresh && vp.found && (sel == null ? vp.km <= 60 : elOk) && fair && near && b.gps === true;
      const tier = tierOf(ty), shiny = vp.found && elOk ? (await this.shinyOf(hex, d, tier)) : false;
      if(!this.row("SELECT 1 AS x FROM ids WHERE id=?",id))return json({error:"auth"},401);
      const rok = cok && ty ? this.yearStamp(id, ty, vp.late ? tw : now) : null, champ = cok && ty ? this.champWave(id, ty, now) : null;
      let seq = 0, firstK = false, firstT = false, ed = null, atlasPoints = 0;
      // prečo úlovok nie je overený (appka to ukáže hráčovi)
      const why = !fresh ? "" : !vp.found ? (vp.known ? "lietadlo sme v dátach o letoch nenašli" : "dáta o letoch boli dočasne nedostupné") : !elOk ? "nízko nad obzorom (" + (Math.floor(sel * 10) / 10).toFixed(1).replace(".", ",") + "°)" : b.gps !== true ? "poloha nebola z čerstvej GPS" : !fair ? "si mimo Slovenska a Česka alebo máš zapnutú VPN" : !near ? "viac ako 30 km od miesta, kde si dnes začal(a)" : "";
      if (fresh && vp.found && elOk) this.sql.exec("INSERT INTO catches(id, hex, t, type, reg, el, ok, shiny) VALUES(?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id, hex) DO UPDATE SET type=excluded.type, ok=MAX(catches.ok, excluded.ok) WHERE catches.type='' AND excluded.type<>''", id, hex, now, ty, vp.reg || "", sel, cok ? 1 : 0, shiny ? 1 : 0);
      if (cok && ty) {
        const had = this.row("SELECT seq FROM typeseq WHERE type=? AND id=?", ty, id);
        if (had) seq = had.seq;
        else {
          const kk = dd ? dd.k : "XX", tw = dd ? dd.town : "";
          firstK = !this.row("SELECT 1 AS x FROM typeseq WHERE type=? AND k=? LIMIT 1", ty, kk);
          firstT = !!tw && !this.row("SELECT 1 AS x FROM typeseq WHERE type=? AND town=? LIMIT 1", ty, tw);
          seq = ((this.row("SELECT MAX(seq) AS m FROM typeseq WHERE type=?", ty) || {}).m || 0) + 1;
          this.sql.exec("INSERT OR IGNORE INTO typeseq(type, id, seq, w, k, town, t) VALUES(?, ?, ?, ?, ?, ?, ?)", ty, id, seq, TIER_W[tier], kk, tw, now);
          if (this.row("SELECT changes() AS c")?.c) atlasPoints = TIER_W[tier] + (seq === 1 ? 100 : 0);
          if (this.cstat) this.cstat.delete(ty); this._players = null;
          if (seq === 1) this.bump("first_sk");
        }
      }
      // edícia „Bol som pri tom“ – stačí overené mávnutie (aj keď typ lietadla nepoznáme); odložené mávnutie sa ráta v čase mávnutia
      if (cok) {
        if (this.relayEnabled() && !vp.emg) this.relayWave(id, hex, vp, k, now);
        const te = vp.late ? tw : now;
        const missionWeek = this.week(te);
        if (this.ensureMissionWeek(this.week(now)) && this.row("SELECT 1 AS x FROM mission_weeks WHERE week=?", missionWeek)) {
          this.sql.exec("INSERT OR IGNORE INTO mission_waves(week, id, day, hex) SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM ids WHERE id=?)",
            missionWeek, id, this.day(te), hex, id);
        }
        const ev = eventEditionAt(te);
        if (ev) ed = this.awardEdition(ev, id, ty, now);
      }
      if (!seen) {
        const town = league ? dd.town : "";
        if (league) this.sql.exec("UPDATE idday SET n = n + 1 WHERE day=? AND id=?", d, id);
        if (!vp.priv) this.sql.exec("INSERT INTO planes(day, hex, call, type, dest) VALUES(?, ?, ?, ?, ?) ON CONFLICT(day, hex) DO UPDATE SET call=COALESCE(NULLIF(excluded.call,''), call), type=COALESCE(NULLIF(excluded.type,''), type), dest=COALESCE(NULLIF(excluded.dest,''), dest)",
          d, hex, (vp.call || String(b.call || "")).replace(/[^A-Z0-9]/gi, "").slice(0, 8), (vp.type || String(b.type || "")).replace(/[^A-Z0-9]/gi, "").slice(0, 6), cleanName(b.dest, 40) || "");
        if (town) this.sql.exec("INSERT INTO towns(day, town, n) VALUES(?, ?, 1) ON CONFLICT(day, town) DO UPDATE SET n = n + 1", d, town);
        // 🗺️ mapa mávania: štvorec ~5 km, verejne len keď v ňom mávalo aspoň 5 rôznych hráčov (deti sa nerátajú)
        if (league && num(b.lat) != null && num(b.lon) != null && !this.isKid(id)) this.sql.exec("INSERT OR IGNORE INTO heatp(m, cell, id) VALUES(?, ?, ?)", d.slice(0, 7), (Math.round(num(b.lat) * 20) / 20).toFixed(2) + "," + (Math.round(num(b.lon) * 20) / 20).toFixed(2), id);
        const tm = this.row("SELECT code, jt FROM tmembers WHERE id=?", id);
        if (tm && league && now - (tm.jt || 0) > 86400e3) this.sql.exec("INSERT INTO tweek(code, wk, n) VALUES(?, ?, 1) ON CONFLICT(code, wk) DO UPDATE SET n = n + 1", tm.code, this.week());
        const g = this.goldenNow(d);
        // zlaté lietadlo: overené blízko (GPS, ≤ 60 km), zo Slovenska, účet starší ako 10 min
        const acct = this.row("SELECT t FROM ids WHERE id=?", id);
        // aktívny pred vyhlásením, aspoň 2 dni v appke, max 1 výhra za týždeň; víťaza žrebujeme, nie rýchlosť
        const pr = this.row("SELECT t FROM pres WHERE id=?", id), wonWk = this.row("SELECT 1 AS x FROM golden WHERE wid=? AND day >= ?", id, this.day(now - 7 * 86400e3));
        const days = (this.row("SELECT COUNT(*) AS c FROM seen WHERE id=?", id) || {c: 0}).c;
        if (g && g.state === 0 && g.hex === hex && league && b.gps === true && vp.km <= 60 && acct && now - acct.t > 6 * 3600e3 && acct.t < g.t && pr && now - pr.t < 5 * 60e3 && days >= 2) {
          this.sql.exec("INSERT OR IGNORE INTO gcand(day, seq, id, nick, k, town, t) VALUES(?, ?, ?, ?, ?, ?, ?)", d, g.seq, id, nk || "Spotter", k, town, now); golden = "entered";
        } else if (g && g.state === 0 && g.hex === hex) {
          // vysvetli, prečo sa mávnutie do zlatej posádky nerátalo
          golden = "no:" + (b.gps !== true ? "gps" : !league ? "league" : vp.km > 60 ? "far" : !acct || now - acct.t <= 6 * 3600e3 || acct.t >= g.t ? "new" : days < 2 ? "days" : "active");
        }
        this.sql.exec("INSERT INTO waves(day, hex, emoji, n) VALUES(?, ?, ?, 1) ON CONFLICT(day, hex, emoji) DO UPDATE SET n = n + 1", d, hex, emoji);
        // ✈️ mávnutia pre cestujúcich: len počet, emoji a mesto (bez mien a účtov)
        const fcall = String(vp.call || "").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 8);
        if (fcall && vp.found && !vp.priv && !vp.mil && !vp.emg && !vp.ground) this.fltWave(d, fcall, hex, ty, fair && dd && near ? (dd.town || "") : "", emoji, now);
        if (league) {
          this.sql.exec("INSERT INTO kraje(day, k, n) VALUES(?, ?, 1) ON CONFLICT(day, k) DO UPDATE SET n = n + 1", d, k);
          this.sql.exec("INSERT INTO totals(day, n) VALUES(?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1", d);
          // dlhodobé súhrny: starosta mesiaca a súhrn roka (denné tabuľky sa po týždni mažú)
          const Y = d.slice(0, 4), yi = (key) => this.sql.exec("INSERT INTO yagg(y, k, n) VALUES(?, ?, 1) ON CONFLICT(y, k) DO UPDATE SET n = n + 1", Y, key);
          if (town) { this.sql.exec("INSERT INTO mayorm(m, town, id, n) VALUES(?, ?, ?, 1) ON CONFLICT(m, town, id) DO UPDATE SET n = n + 1", d.slice(0, 7), town, id); yi("t:" + town); }
          yi("k:" + k);
          if (!vp.priv) { const pl = this.row("SELECT call, type, dest FROM planes WHERE day=? AND hex=?", d, hex) || {}; this.sql.exec("INSERT INTO yplane(y, hex, call, type, dest, n) VALUES(?, ?, ?, ?, ?, 1) ON CONFLICT(y, hex) DO UPDATE SET n = n + 1, call=COALESCE(NULLIF(excluded.call,''), call), dest=COALESCE(NULLIF(excluded.dest,''), dest)", Y, hex, pl.call || "", pl.type || "", pl.dest || ""); }
        }
      }
      // 👯 spoločné mávnutie: kamarát zamával tomu istému lietadlu za posledných 10 minút
      let together = null;
      if (!seen) { const fw = this.row("SELECT w.id AS id FROM wavelog w JOIN friends f ON f.b = w.pid WHERE f.a=? AND w.day=? AND w.hex=? AND w.t > ? AND w.id <> ? LIMIT 1", pdx, d, hex, now - 10 * 60e3, id); if (fw) { const nk = this.row("SELECT nick FROM nicks WHERE id=?", fw.id); together = {n: (nk && nk.nick) || "Kamarát"}; } }
      // 🔎 diagnostika overenia (pre /admin, 7 dní)
      // 🤝 pozvaný kamarát prvýkrát overene zamával – pozývajúci dostane odmenu (pri ďalšej obnove /api/sky)
      if (cok) this.sql.exec("UPDATE refl SET ok=1 WHERE id=? AND ok=0", id);
      if (cok && !vp.priv && !vp.late && !vp.emg) this.recordWave(id, vp, ty, now);
      if (fresh) this.sql.exec("INSERT INTO wavewhy(id, t, hex, type, el, ok, why) VALUES(?, ?, ?, ?, ?, ?, ?)", id, now, hex, ty || String(b.type || "").replace(/[^A-Z0-9]/gi, "").slice(0, 5).toUpperCase(), sel, cok ? 1 : 0, cok ? "" : why);
      return json({ok: true, lgCap, dup: seen, golden, together, plane: this.plane(d, hex), shiny, seq, firstK, firstT, ed, atlasPoints, rok, champ, el: sel == null ? null : Math.round(sel), ver: cok ? 1 : 0, why: cok ? "" : why, type: ty});
    }
    if (p === "/api/nick" && req.method === "POST") {
      const id = cleanId(B.id);
      if (this.isKid(id)) return json({error: "kid"}, 403);
      const input = typeof B.nick === "string" ? B.nick.normalize("NFKC").trim() : "";
      if (input.length > 20) return json({error: "length"}, 400);
      const nick = this.nm(input);
      if (nick == null) return json({error: "name"}, 400);
      if ([...nick].length < 2) return json({error: "length"}, 400);
      if (lc(nick) === "spotter") return json({error: "default"}, 400);
      if (this.nickTaken(id, nick)) return json({error: "taken"}, 409);
      if (!this.rate("nick:" + id, 8, 3600e3)) return json({error: "rate"}, 429);
      const save = () => {
        this.sql.exec("INSERT INTO nicks(id, nick, lc, edited) VALUES(?, ?, ?, 1) ON CONFLICT(id) DO UPDATE SET nick=excluded.nick, lc=excluded.lc, edited=1", id, nick, lc(nick));
        this.sql.exec("UPDATE tmembers SET nick=?, lc=? WHERE id=?", nick, lc(nick), id);
        this.sql.exec("DELETE FROM hidden WHERE id=?", id);
        this._staff = null;
      };
      if (this.ctx.storage.transactionSync) this.ctx.storage.transactionSync(save);
      else save();
      return json({ok: true, nick});
    }
    if (p === "/api/kid" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), on = b.on ? 1 : 0;
      if (on) this.enableKidMode(id, await this.pid(id));
      else this.sql.exec("UPDATE ids SET kid=0 WHERE id=?", id);
      return json({ok: true, kid: on});
    }
    if (p === "/api/records" && req.method === "POST") {
      // v227: 🏆 týždenné rekordy a majstrovská výzva (mená len prezývky, deti ako Spotter)
      const b = await body(), id = cleanId(b.id);
      if (!this.rate("rec:" + iph, 120, 60e3)) return json({error: "rate"}, 429);
      const me = id && (await this.authed(id, b.tok)) ? id : "";
      return json(this.recordsFor(me, now));
    }
    if (p === "/api/rocnik" && req.method === "POST") {
      // v238: 📅 Ročník – moje pečiatky a poradie (mená len prezývky, deti ako Spotter)
      const b = await body(), id = cleanId(b.id);
      if (!this.rate("rok:" + iph, 120, 60e3)) return json({error: "rate"}, 429);
      const me = id && (await this.authed(id, b.tok)) ? id : "";
      return json(this.yearFor(me, now));
    }
    if (p === "/api/title" && req.method === "POST") {
      // v241: 🧭 titul z Kariéry – len kód odboru a stupňa, text skladá appka (žiadny voľný text), deti nie
      const b = await body(), id = cleanId(b.id);
      if (!(await this.authed(id, b.tok))) return json({error: "auth"}, 401);
      if (this.isKid(id)) return json({error: "kid"}, 403);
      if (!/^[tfady][1-5]$/.test(b.t || "")) return json({error: "bad"}, 400);
      if (!this.rate("ttl:" + id, 30, 3600e3)) return json({error: "rate"}, 429);
      this.sql.exec("UPDATE nicks SET ttl=? WHERE id=?", b.t, id);
      return json({ok: true});
    }
    if (p === "/api/champs" && req.method === "POST") {
      // v240: 👑 šampióni typov a moje počty stretnutí
      const b = await body(), id = cleanId(b.id);
      if (!this.rate("chm:" + iph, 120, 60e3)) return json({error: "rate"}, 429);
      return json(this.champsFor(id && (await this.authed(id, b.tok)) ? id : "", now));
    }
    if (p === "/api/hunt" && req.method === "POST") {
      // v227: 🎯 lovecký zoznam – najviac 3 typy, ktoré hráč chce stretnúť (upozornenie cez push)
      const b = await body(), id = cleanId(b.id);
      if (!(await this.authed(id, b.tok))) return json({error: "auth"}, 401);
      if (!this.rate("hunt:" + id, 60, 3600e3)) return json({error: "rate"}, 429);
      const types = [...new Set((Array.isArray(b.types) ? b.types : []).map(t => normalizeType(String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))).filter(t => t && (ATLAS_TYPES.has(t) || Object.hasOwn(TYPES_SRV, t))))].slice(0, 3);
      this.sql.exec("DELETE FROM hunt WHERE id=?", id);
      const names = b.names && typeof b.names === "object" ? b.names : {};
      for (const ty of types) this.sql.exec("INSERT OR IGNORE INTO hunt(id, ty, t, nm) VALUES(?, ?, ?, ?)", id, ty, now, cleanName(names[ty], 32) || "");
      return json({ok: true, types});
    }
    if (p === "/api/where") {
      // v227: 📍 kde je teraz – najbližšie lietadlo chýbajúceho typu v snímke nad SR, ČR a okolím
      const coordinates = radarCoordinates(qp("lat"), qp("lon"), 40);
      if (!coordinates) return json({error: "far"}, 404);
      if (!this.rate("where:" + iph, 60, 60e3)) return json({error: "rate"}, 429);
      const types = [...new Set(String(qp("types") || "").toUpperCase().split(",").map(t => normalizeType(t.replace(/[^A-Z0-9]/g, "").slice(0, 5))).filter(Boolean))].slice(0, 3);
      if (!types.length) return json({error: "bad"}, 400);
      this._radarWant = Date.now();
      const sn = await this.snapshot();
      if (!sn || Date.now() - sn.t > RADAR_PREVIEW_AGE) return json({error: "stale"}, 503, {"Retry-After": "15"});
      return json({planes: this.whereNow(types, coordinates.la, coordinates.lo, sn), t: sn.t});
    }
    if (p === "/api/division" && req.method === "POST") {
      // 🏅 divízie po 30: hráči s podobným počtom overených mávnutí tento týždeň (aj začiatočník má šancu byť prvý)
      const b = await body(), id = cleanId(b.id);
      if (!(await this.authed(id, b.tok))) return json({error: "auth"}, 401);
      const wk = this.week(now);
      const myS = (this.row("SELECT SUM(n) AS s FROM idday WHERE day >= ? AND id=?", wk, id) || {}).s | 0;
      if (!this._div || this._div.wk !== wk || now - this._div.t > 300e3 || (myS > 0 && !this._div.pos.has(id))) {
        const all = this.sql.exec("SELECT id, SUM(n) AS s FROM idday WHERE day >= ? GROUP BY id HAVING s > 0 ORDER BY s DESC, id LIMIT 30000", wk).toArray();
        const pos = new Map(); all.forEach((r, i) => pos.set(r.id, i)); this._div = {wk, t: now, all, pos};
      }
      const D = this._div, i = D.pos.get(id), dn = Math.ceil(D.all.length / 30);
      if (i == null) return json({div: null, divs: dn, players: D.all.length});
      const no = Math.floor(i / 30), part = D.all.slice(no * 30, no * 30 + 30);
      const rows = part.map(r => { const x = this.row("SELECT n.nick, n.ttl, i.kid FROM ids i LEFT JOIN nicks n ON n.id = i.id WHERE i.id=?", r.id) || {}; return {n: r.id === id ? "Ty" : (x.kid || !x.nick ? "Spotter" : x.nick), ...(x.ttl && !x.kid && x.nick && x.nick !== "Spotter" ? {ttl: x.ttl} : {}), ...this.adm(r.id), w: r.id === id ? Math.max(r.s, myS) : r.s, me: r.id === id}; }).sort((a, b) => b.w - a.w);
      return json({div: no + 1, divs: dn, rank: rows.findIndex(r => r.me) + 1, of: part.length, rows, rival: this.rivalFor(id, now), med: this.medalsOf(id)});
    }
    if ((p === "/api/recap" || p === "/api/rank" || p === "/api/rival") && req.method === "POST") {
      const b = await body(), id = cleanId(b.id);
      if (!(await this.authed(id, b.tok))) return json({error: "auth"}, 401);
      if (!this.rate("res:" + id, 600, 86400e3)) return json({error: "rate"}, 429);
      if (p === "/api/recap") return json(this.recapFor(id, now));
      if (this.isKid(id)) return json({error: "kid"}, 403);
      if (p === "/api/rank") return ["day", "types", "fame"].includes(b.v) ? json(this.rankFor(id, b.v, now)) : json({error: "bad"}, 400);
      const rival = this.rivalFor(id, now);
      if (!rival) return json({error: "none"}, 404);
      this.sql.exec("UPDATE rivals SET ok=1 WHERE wk=? AND id=?", this.week(now), id);
      return json({ok: true, rival: {...rival, ok: true}});
    }
    if (p === "/api/friends" && req.method === "POST") {
      const b = await body(), pd = await this.pid(cleanId(b.id));
      if (b.remove) { const o = String(b.remove).replace(/[^A-Za-z0-9]/g, "").slice(0, 16); this.sql.exec("DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)", pd, o, o, pd); return json({ok: true}); }
      // týždenné mávnutia overené serverom – súboj kamarátov sa nedá sfalšovať v mobile
      const cc = x => (this.row("SELECT COUNT(*) AS c FROM catches WHERE id=? AND ok=1", x) || {c: 0}).c;
      const wk0 = this.day(now - ((new Date(this.day(now) + "T12:00:00Z").getUTCDay() + 6) % 7) * 86400e3), wk = x => (this.row("SELECT COUNT(*) AS c FROM wavelog WHERE pid=? AND day>=? AND lg=1", x, wk0) || {c: 0}).c;
      const list = this.sql.exec("SELECT b FROM friends WHERE a=? LIMIT 50", pd).toArray();
      const out = [];
      for (const r of list) { let ids = this.sql.exec("SELECT id FROM wavelog WHERE pid=? LIMIT 1", r.b).toArray(); if (!ids.length) ids = this.sql.exec("SELECT id FROM ids WHERE pid=? LIMIT 1", r.b).toArray(); const nk = ids.length ? this.row("SELECT nick FROM nicks WHERE id=?", ids[0].id) : null; out.push({p: r.b, n: (nk && nk.nick) || "Kamarát", ...(ids.length ? this.adm(ids[0].id) : {}), w: wk(r.b), c: ids.length ? cc(ids[0].id) : 0}); }
      return json({friends: out, me: wk(pd), meC: cc(cleanId(b.id))});
    }
    if (p === "/api/mydata" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), pd = await this.pid(id);
      const account = this.row("SELECT t, ls, kid FROM ids WHERE id=?", id);
      if(!account)return json({error:"auth"},401);
      const out = {vytvorene: new Date(account.t).toISOString(), poslednaAktivita: account.ls, detskyRezim: !!account.kid};
      for (const table of PLAYER_DATA_TABLES) {
        if (table === "xfer") continue; // jednorazový prístupový kód
        out[table] = this.sql.exec(`SELECT * FROM ${table} WHERE id=?`, id).toArray().map(({id, lc, sub, other, partner, source, edited, rid, ...row}) => row);
      }
      const synced = this.row("SELECT backup FROM player_accounts WHERE id=?", id);
      if (synced) out.zalohaZbierky = JSON.parse(synced.backup);
      out.kamarati = (this.row("SELECT COUNT(*) AS c FROM friends WHERE a=?", pd) || {c: 0}).c;
      out.pozvanky = (this.row("SELECT n FROM refs WHERE pid=?", pd) || {n: 0}).n;
      out.gifts = this.sql.exec("SELECT type, t, CASE WHEN id=? THEN 'sent' ELSE 'received' END AS direction FROM gifts WHERE id=? OR used=?", id, id, id).toArray();
      out.duelres = this.sql.exec("SELECT t, res, CASE WHEN src=? THEN 'sent' ELSE 'received' END AS direction FROM duelres WHERE pid=? OR src=?", id, pd, id).toArray();
      out.teams = this.sql.exec("SELECT name, t FROM teams WHERE owner=?", id).toArray();
      out.golden = this.sql.exec("SELECT day, seq, type, wnick, wk, wtown, wt FROM golden WHERE wid=?", id).toArray();
      return json(out);
    }
    if (p === "/api/xfer" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), data = b.data;
      if (!this.rate("xfer:" + id, 10, 3600e3)) return json({error: "rate"}, 429);
      if (typeof data !== "string" || !objectJSON(data)) return json({error: "bad"}, 400);
      if (TEXT_ENCODER.encode(data).byteLength > TRANSFER_DATA_BYTES) return json({error: "big"}, 413);
      let code;
      do { code = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => "0123456789ABCDEFGHJKMNPQRSTVWXYZ"[b & 31]).join(""); }
      while (this.row("SELECT 1 AS x FROM xfer WHERE code=?", code) || this.row("SELECT 1 AS x FROM xfer_receipts WHERE code=?", code));
      this.sql.exec("DELETE FROM xfer WHERE id=? OR t < ?", id, now - 10 * 60e3);
      this.sql.exec("INSERT INTO xfer(code, id, data, t) VALUES(?, ?, ?, ?)", code, id, data, now);
      return json({code, ttl: 600});
    }

    if (p === "/api/admin" && req.method === "POST") {
      const b = await body(); { const g = this.adminGate(u, req, b.key, iph); if (g) return g; }
      if (Object.hasOwn(b,"erasePlayer")) return this.adminErasePlayer(b.erasePlayer,b,iph,now);
      if (Object.hasOwn(b, "staff")) return this.adminStaff(b.staff, b, iph);
      if (b.resetAction) {
      if (b.resetAction === "prepare") {
        const nonce = crypto.randomUUID();
        this.setMeta("wipe_nonce", nonce);
        this.setMeta("wipe_until", now + 5 * 60e3);
        const users = (this.row("SELECT COUNT(*) AS c FROM ids") || {}).c || 0;
        const cards = (this.row("SELECT COUNT(*) AS c FROM typeseq") || {}).c || 0;
        return json({ok:true,phase:"prepare",nonce,expires:now + 5 * 60e3,users,cards,epoch:Number(this.getMeta("player_reset_epoch")||0)});
      }
      if (b.resetAction !== "execute" || b.confirm !== "VYMAZAT VSETKY DATA"
        || typeof b.nonce !== "string"
        || !sameStr(b.nonce, this.getMeta("wipe_nonce") || "")
        || now > Number(this.getMeta("wipe_until") || 0)) return json({error:"confirm"}, 400);
      // Všetky herné tabuľky, identity, prvé overenia, štatistiky a ligy.
      // Whitelist: žiadne dynamicky zadané SQL názvy a žiadne systémové tabuľky.
      const wipe = ["waves","waveby","wavelog","relay_waves","kraje","totals","pres","nicks","subs",
        "tracks","msgs","queue","moments","momentby","planes","towns","mails","maildel",
        "maildeliv","golden","teams","tmembers","tweek","ids","rl","friends","reminders",
        "catches","heatp","typeseq","edcatch","wavewhy","gifts","mayorhof","mayorm",
        "yagg","yplane","seen","reports","banned","idday","funnel","refs","refl","hunt","wrec","masterwin","yseen","tenc","wkres","rivals","errs",
        "gcand","flt","fltw","xfer","xfer_receipts","player_accounts","account_codes","sig","hidden","streaks","duelres","mission_waves","mission_weeks","daily"];
      const nextEpoch = Number(this.getMeta("player_reset_epoch")||0) + 1;
      // Durable Object serializuje operácie; reset celého DB sa vykoná synchronne.
      for (const table of wipe) this.sql.exec("DELETE FROM " + table);
      this.sql.exec("DELETE FROM meta WHERE k NOT IN ('flags','specials','mig3','player_reset_epoch','mission_goal')");
      this.setMeta("player_reset_epoch", nextEpoch);
      this._gameSnap=null;this._wk=null;this._div=null;this._year=null;this._players=null;this._staff=null;
      this.cstat=new Map();this._spec=null;
      return json({ok:true,phase:"complete",epoch:nextEpoch,clearedTables:wipe.length});
      }
      if (b.missionGoal !== undefined) {
        if (!Number.isSafeInteger(b.missionGoal) || b.missionGoal < -1 || b.missionGoal > 1000000)
          return json({error: "mission_goal"}, 400);
        const week = this.week(now);
        this.ensureMissionWeek(week);
        this.setMeta("mission_goal", b.missionGoal);
        return json({ok: true, missionGoal: b.missionGoal, currentGoal: this.ensureMissionWeek(week)});
      }
      if (b.flags && typeof b.flags === "object") this.setMeta("flags", JSON.stringify({santaPush: b.flags.santaPush !== false, sunWave: b.flags.sunWave !== false, edPush: b.flags.edPush !== false, social: b.flags.social === "min" ? "min" : "full", hideMil: b.flags.hideMil === true}));
      // OPS-05: záložka obnovy pred rizikovou zmenou (Durable Object vie obnoviť databázu k tomuto bodu)
      if (b.bookmark === true && this.ctx.storage.getCurrentBookmark) {
        const bm = await this.ctx.storage.getCurrentBookmark(), list = JSON.parse(this.getMeta("bookmarks") || "[]");
        list.unshift({t: now, bm}); this.setMeta("bookmarks", JSON.stringify(list.slice(0, 20)));
      }
      if (typeof b.specials === "string") {
        // 🎨 špeciálne nátery a 🥇 prvé lety – riadky „OM-ABC = Retro náter“ alebo „2026-12-15 WZZ1234 = Prvý let do Dubaja“
        const lv = {}, fi = [];
        for (const ln of b.specials.split(/\r?\n/).slice(0, 300)) { const m = ln.split("="); if (m.length < 2) continue; const l = m[0].trim().toUpperCase(), txt = cleanName(m.slice(1).join("=").trim(), 60); if (!txt) continue;
          const f = l.match(/^(\d{4}-\d{2}-\d{2})\s+([A-Z0-9]{3,8})$/); if (f) fi.push({d: f[1], call: f[2], txt}); else if (/^[A-Z0-9-]{3,8}$/.test(l)) lv[l] = txt; }
        this.setMeta("specials", JSON.stringify({lv, fi})); this._spec = null;
      }
      if (b.unban) { this.sql.exec("DELETE FROM banned WHERE name=?", lc(b.unban)); this.sql.exec("DELETE FROM reports WHERE name=?", lc(b.unban)); this.sql.exec("UPDATE hidden SET appeal=3 WHERE name=?", lc(b.unban)); } // 3 = meno vrátené (appka ho ukáže)
      if (b.hideReport) {
        const name = lc(b.hideReport);
        const report = this.row("SELECT why FROM reports WHERE name=? ORDER BY t DESC LIMIT 1", name);
        if (report) this.hideReportedName(name, report.why || "ine", now);
      }
      if (b.dismissReport) this.sql.exec("DELETE FROM reports WHERE name=?", lc(b.dismissReport));
      if (b.confirm) { this.sql.exec("UPDATE banned SET ok=1, appeal=0 WHERE name=?", lc(b.confirm)); this.sql.exec("UPDATE hidden SET appeal=2 WHERE name=?", lc(b.confirm)); } // 2 = zamietnuté
      const sig = this.sql.exec("SELECT day, k, n FROM sig WHERE day >= ? ORDER BY day DESC, n DESC", this.day(now - 3 * 86400e3)).toArray();
      const fronta = this.sql.exec("SELECT name, why || CASE WHEN COALESCE(appeal, 0)=1 THEN ' · ✋ ODVOLANIE' ELSE '' END AS why, t FROM banned WHERE COALESCE(ok, 0)=0 OR COALESCE(appeal, 0)=1 ORDER BY COALESCE(appeal, 0) DESC, t DESC LIMIT 30").toArray();
      const pending = this.sql.exec("SELECT name, MAX(t) AS t, COUNT(*) AS count FROM reports WHERE name NOT IN (SELECT name FROM banned) GROUP BY name ORDER BY t DESC LIMIT 30").toArray();
      let overenie = null;
      if (b.nick) { const ids = this.sql.exec("SELECT id FROM nicks WHERE lc=? LIMIT 3", lc(String(b.nick))).toArray().map(r => r.id);
        overenie = ids.map(i => ({karticky: (this.row("SELECT COUNT(*) AS c FROM typeseq WHERE id=?", i) || {c: 0}).c, mavnutia: this.sql.exec("SELECT t, type, el, ok, why FROM wavewhy WHERE id=? ORDER BY t DESC LIMIT 15", i).toArray()})); }
      return json({flags: this.flags(), zalozky: JSON.parse(this.getMeta("bookmarks") || "[]").slice(0, 5), naKontrolu: fronta, podnety: pending, signaly: sig, overenie, specials: JSON.parse(this.getMeta("specials") || '{"lv":{},"fi":[]}')});
    }
    if (p === "/api/appeal" && req.method === "POST") {
      // ✋ odvolanie: hráč, ktorému sme skryli meno, požiada o ľudskú kontrolu (raz)
      const b = await body(), id = cleanId(b.id);
      if (!(await this.authed(id, b.tok))) return json({error: "auth"}, 401);
      const h = this.row("SELECT name, appeal FROM hidden WHERE id=?", id);
      if (!h) return json({ok: false});
      if (!h.appeal) { this.sql.exec("UPDATE hidden SET appeal=1 WHERE id=?", id); this.sql.exec("UPDATE banned SET appeal=1, ok=0 WHERE name=?", h.name); }
      return json({ok: true, appeal: h.appeal || 1});
    }
    if (p === "/api/report" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), name = lc(b.name).slice(0, 24);
      if (!name || name === "spotter") return json({error: "name"}, 400);
      if (!this.rate("rep:" + id, 10, 86400e3) || !this.rate("repip:" + iph, 100, 86400e3)) return json({error: "rate"}, 429);
      const acct = this.row("SELECT t FROM ids WHERE id=?", id), days = (this.row("SELECT COUNT(*) AS c FROM seen WHERE id=?", id) || {c: 0}).c;
      const trusted = acct && now - acct.t >= 86400e3 && days >= 2;
      const exists = ["nicks", "teams", "mails", "tmembers"].some(t => this.row(`SELECT 1 AS x FROM ${t} WHERE lc=? LIMIT 1`, name));
      if (!exists) return json({error: "gone"}, 404);
      const why = ["urazlive", "sikana", "osobne", "sex", "ine"].includes(b.why) ? b.why : "ine";
      this.sql.exec("INSERT OR IGNORE INTO reports(name, id, t, why) VALUES(?, ?, ?, ?)", name, id, now, why);
      const n = (this.row("SELECT COUNT(*) AS c FROM reports r JOIN ids i ON i.id=r.id WHERE r.name=? AND i.t <= ? AND (SELECT COUNT(*) FROM seen s WHERE s.id=i.id) >= 2", name, now - 86400e3) || {c: 0}).c;
      const serious = why === "osobne" || why === "sex";
      const hidden = n >= 3 || (serious && !!trusted);
      if (hidden) {
        this.hideReportedName(name, why, now);
        this.bump("ban"); this.alert("ban", "🚩 Meno čaká na kontrolu v /admin");
      }
      return json({ok: true, hidden});
    }
    if (p === "/api/friend" && req.method === "POST") {
      const b = await body(), me = await this.pid(cleanId(b.id)), other = String(b.pid || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
      if (other.length !== 16 || other === me) return json({error: "bad"}, 400);
      if (!(await this.fkOk(other, b.fk))) return json({error: "expired"}, 400);
      const target=this.row("SELECT kid FROM ids WHERE pid=?",other);
      if(!target||!this.row("SELECT 1 AS x FROM ids WHERE id=?",cleanId(b.id)))return json({error:"gone"},404);
      if (this.isKid(cleanId(b.id)) || target.kid) return json({error: "kid"}, 403);
      if (!this.rate("friend:" + iph, 500, 86400e3)) return json({error: "rate"}, 429);
      this.sql.exec("INSERT OR IGNORE INTO friends(a, b) VALUES(?, ?)", me, other);
      this.sql.exec("INSERT OR IGNORE INTO friends(a, b) VALUES(?, ?)", other, me);
      const fn = this.row("SELECT n.nick FROM nicks n JOIN ids i ON i.id=n.id WHERE i.pid=? AND NOT EXISTS(SELECT 1 FROM hidden h WHERE h.id=n.id)", other);
      return json({ok: true, n: fn?.nick || ""});
    }
    if (p === "/api/forget" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id);
      if (id.length < 8 || typeof b.tok !== "string" || !b.tok) return json({error: "auth"}, 401);
      const revokedKey = await this.revokedKey(id);
      const proof = await this.revokedKey(id, b.tok);
      const revoked = this.row("SELECT proof FROM revoked_devices WHERE key=?", revokedKey);
      if (revoked) return sameStr(revoked.proof || "", proof) ? json({ok: true}) : json({error: "auth"}, 401);
      const account=this.row("SELECT pid,ep FROM ids WHERE id=?",id);
      if(!account)return json({error:"auth"},401);
      const pd = account.pid||await this.pid(id);
      const expected=await this.tokE(id,account.ep||0);
      const erase = () => {
        const done=this.row("SELECT proof FROM revoked_devices WHERE key=?",revokedKey);
        if(done)return sameStr(done.proof||"",proof);
        const current=this.row("SELECT ep FROM ids WHERE id=?",id);
        if(!current||(current.ep||0)!==(account.ep||0)||!sameStr(expected,b.tok))return false;
        this.sql.exec("INSERT OR IGNORE INTO revoked_devices(key, proof) VALUES(?, ?)", revokedKey, proof);
        this.erasePlayerData(id, pd);
        return true;
      };
      const erased=this.ctx.storage.transactionSync ? this.ctx.storage.transactionSync(erase) : erase();
      return erased ? json({ok:true}) : json({error:"auth"},401);
    }
    if (p === "/api/mail" && req.method === "POST") {
      if (this.isKid(cleanId((await body()).id))) return json({error: "kid"}, 403);
      const b = await body(), id = cleanId(b.id), hex = cleanHex(b.hex), msg = Math.max(0, Math.min(11, num(b.msg, 0) | 0)), la = num(b.lat), lo = num(b.lon);
      if (id.length < 8 || !hex || la == null || lo == null) return json({error: "bad"}, 400);
      if (!this.rate("mail:" + iph, 600, 86400e3)) return json({error: "limit"}, 429);
      const vp = await this.verifyPlane(hex, la, lo);
      if(!this.row("SELECT 1 AS x FROM ids WHERE id=?",id))return json({error:"auth"},401);
      if (vp.found && (vp.ground || vp.km > (Number(this.env.CHEAT_FAR_KM) || 130))) return json({error: "far"}, 422);
      const fair = (country === "SK" || country === "CZ") && !ipFar(la, lo);
      const cnt = (this.row("SELECT COUNT(*) AS c FROM mails WHERE day=? AND id=?", d, id) || {c: 0}).c;
      if (cnt >= 30) return json({error: "limit"}, 429);
      if (this.row("SELECT 1 AS x FROM mails WHERE day=? AND hex=? AND id=?", d, hex, id)) return json({ok: true, dup: true});
      const MEMO = ["☀️","🇸🇰","✈️","👋","🌙","☁️","😊","🔥","🙏","🛋️","🌄","🪟"];
      // vlastný text (v220): filter ako pri menách; nevhodný text appka vráti hráčovi na úpravu
      const txt = b.txt ? cleanMsg(b.txt) : "";
      if (b.txt && !txt) { this.bump("mail_txt_bad"); return json({error: "txt"}, 422); }
      if (txt && !this.rate("mailtxt:" + iph, 60, 86400e3)) return json({error: "limit"}, 429);
      this.sql.exec("INSERT INTO mails(day, hex, id, nick, town, k, msg, emoji, t, lc, txt) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", d, hex, id, this.nmOf(id, b.nick) || "", fair ? townOf(la, lo) : "", fair ? krajOf(la, lo) : "XX", msg, txt ? "✉️" : (MEMO[msg] || "✉️"), now, lc(b.nick), txt);
      if (txt) this.bump("mail_txt");
      const on = (this.row("SELECT COUNT(*) AS c FROM mails WHERE day=? AND hex=?", d, hex) || {c: 0}).c;
      return json({ok: true, on});
    }
    if (p === "/api/mailrep" && req.method === "POST") {
      // 🚩 nahlásenie vlastného textu pozdravu: dôveryhodný hráč ho skryje hneď, inak dvaja
      const b = await body(), id = cleanId(b.id), mid = num(b.mid, 0) | 0;
      if (!mid) return json({error: "bad"}, 400);
      if (!this.rate("rep:" + id, 10, 86400e3) || !this.rate("repip:" + iph, 100, 86400e3)) return json({error: "rate"}, 429);
      const m = this.row("SELECT mid, rep, txt FROM mails WHERE mid=?", mid);
      if (!m || !m.txt) return json({ok: true, hidden: true});
      const acct = this.row("SELECT t FROM ids WHERE id=?", id), days = (this.row("SELECT COUNT(*) AS c FROM seen WHERE id=?", id) || {c: 0}).c;
      const trusted = acct && now - acct.t >= 86400e3 && days >= 2;
      this.sql.exec("UPDATE mails SET rep = rep + 1 WHERE mid=?", mid);
      const hidden = trusted || m.rep + 1 >= 2;
      if (hidden) { this.sql.exec("UPDATE mails SET txt='' WHERE mid=?", mid); this.bump("mail_hidden"); }
      return json({ok: true, hidden});
    }
    if (p === "/api/flight" && req.method === "GET") {
      // ✈️ Môj let: kto mával cestujúcim (len mestá, počty a emoji)
      if (!this.rate("flt:" + iph, 900, 3600e3)) return json({error: "rate"}, 429);
      const q = String(qp("q") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8), fk = String(qp("fk") || "").replace(/[^0-9A-Za-z:-]/g, "").slice(0, 40);
      const day = /^\d{4}-\d{2}-\d{2}$/.test(qp("day") || "") ? qp("day") : "";
      let f = null;
      if (fk) f = this.row("SELECT * FROM flt WHERE fk=?", fk);
      else if (q.length >= 3) f = day ? this.row("SELECT * FROM flt WHERE (call=? OR iata=?) AND day=? ORDER BY t1 DESC LIMIT 1", q, q, day)
        : this.row("SELECT * FROM flt WHERE (call=? OR iata=?) AND day>=? ORDER BY t1 DESC LIMIT 1", q, q, this.day(now - 2 * 86400e3));
      if (!f) return json({error: "notfound"}, 404, {"Cache-Control": "public, max-age=30"});
      const towns = {}, emoji = {};
      for (const r of this.sql.exec("SELECT town, emoji, n FROM fltw WHERE fk=?", f.fk).toArray()) { emoji[r.emoji] = (emoji[r.emoji] || 0) + r.n; if (r.town) towns[r.town] = (towns[r.town] || 0) + r.n; }
      const tl = Object.entries(towns).sort((a, c) => c[1] - a[1]).slice(0, 40).map(([t, n]) => { const c = TOWNS.find(x => x[0] === t) || CZ_TOWNS.find(x => x[0] === t); return {t, n, la: c ? c[1] : null, lo: c ? c[2] : null}; });
      const mails = this.sql.exec("SELECT msg, txt, rep, town, emoji FROM mails WHERE day=? AND hex=? AND t>=? AND t<=? ORDER BY t LIMIT 30", f.day, f.hex, f.t0 - 3 * 3600e3, f.t1 + 3600e3).toArray()
        .map(m => ({i: m.msg | 0, m: m.rep ? "" : (m.txt || ""), town: m.town || "", e: m.emoji || "✉️"}));
      return json({...this.fltOut(f), towns: tl, emoji, mails}, 200, {"Cache-Control": "public, max-age=60"});
    }
    if (p === "/api/flights" && req.method === "GET") {
      if (!this.rate("flt:" + iph, 900, 3600e3)) return json({error: "rate"}, 429);
      const day = /^\d{4}-\d{2}-\d{2}$/.test(qp("day") || "") ? qp("day") : d;
      const q = String(qp("q") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
      const c = String(qp("c") || "").toLowerCase().replace(/[^\p{L} ]/gu, "").trim().slice(0, 30);
      const rows = q ? this.sql.exec("SELECT * FROM flt WHERE day=? AND (call LIKE ? OR iata LIKE ? OR oi=? OR di=?) ORDER BY n DESC, t1 DESC LIMIT 40", day, q + "%", q + "%", q, q).toArray()
        : c ? this.sql.exec("SELECT * FROM flt WHERE day=? AND (lower(dest) LIKE ? OR lower(orig) LIKE ? OR lower(al) LIKE ?) ORDER BY n DESC, t1 DESC LIMIT 40", day, "%" + c + "%", "%" + c + "%", "%" + c + "%").toArray()
        : this.sql.exec("SELECT * FROM flt WHERE day=? ORDER BY n DESC, t1 DESC LIMIT 40", day).toArray();
      const tot = this.row("SELECT COUNT(*) AS f, SUM(n) AS n FROM flt WHERE day=?", day) || {};
      return json({day, flights: tot.f || 0, waves: tot.n || 0, list: rows.map(f => this.fltOut(f))}, 200, {"Cache-Control": "public, max-age=60"});
    }
    if (p === "/api/team" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id);
      if (id.length < 8) return json({error: "bad"}, 400);
      if (this.isKid(id) && b.action !== "leave") return json({error: "kid"}, 403);
      const managedNick = this.row("SELECT nick FROM nicks WHERE id=? AND edited=1", id);
      const nick = managedNick?.nick || this.nmOf(id, b.nick) || "Spotter";
      if (b.action === "create") {
        const name = this.nm(b.name, 24); if (!name) return json({error: "name"}, 400);
        if (!this.rate("team:" + iph, 40, 86400e3)) return json({error: "rate"}, 429);
        let code; do { code = Array.from({length: 6}, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join(""); } while (this.row("SELECT 1 AS x FROM teams WHERE code=?", code));
        this.sql.exec("INSERT INTO teams(code, name, t, lc, owner) VALUES(?, ?, ?, ?, ?)", code, name, now, lc(name), id);
        this.sql.exec("INSERT INTO tmembers(id, code, nick, lc, jt) VALUES(?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET code=excluded.code, nick=excluded.nick, lc=excluded.lc, jt=CASE WHEN tmembers.code=excluded.code THEN tmembers.jt ELSE excluded.jt END", id, code, nick, lc(nick), now);
        return json({ok: true, code, name});
      }
      if (b.action === "join") {
        if (!this.rate("tjoin:" + iph, 200, 3600e3)) return json({error: "rate"}, 429);
        const code = String(b.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6), t = this.row("SELECT * FROM teams WHERE code=?", code);
        if (!t) return json({error: "notfound"}, 404);
        this.sql.exec("INSERT INTO tmembers(id, code, nick, lc, jt) VALUES(?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET code=excluded.code, nick=excluded.nick, lc=excluded.lc, jt=CASE WHEN tmembers.code=excluded.code THEN tmembers.jt ELSE excluded.jt END", id, code, nick, lc(nick), now);
        return json({ok: true, code, name: t.name});
      }
      if (b.action === "leave") { this.sql.exec("DELETE FROM tmembers WHERE id=?", id); return json({ok: true}); }
      return json({error: "bad"}, 400);
    }
    if (p === "/api/remind" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), at = Math.round(num(b.at, 0));
      if (!this.row("SELECT 1 AS x FROM subs WHERE id=?", id)) return json({error: "nosub"}, 400);
      if (!(at > now && at < now + 48 * 3600e3)) return json({error: "bad"}, 400);
      if (b.kind !== "post" && (this.row("SELECT COUNT(*) AS c FROM reminders WHERE id=?", id) || {c: 0}).c >= 5) return json({error: "rate"}, 429);
      const nm = b.kind === "css" ? "Čínska stanica Tiangong" : "ISS";
      const dir = String(b.dir || "").replace(/[^a-záäčďéíĺľňóôŕšťúýž -]/gi, "").slice(0, 20), mx = Math.max(10, Math.min(90, Math.round(num(b.max, 30))));
      if (b.kind === "soon") {
        // ✈️ „Upozorni ma“: lietadlo, ktoré appka predpovedala nad hráčom
        const what = cleanName(String(b.what || ""), 40) || "Lietadlo", dir2 = String(b.dir || "").replace(/[^a-záäčďéíĺľňóôŕšťúýž -]/gi, "").slice(0, 20);
        this.sql.exec("INSERT OR REPLACE INTO reminders(id, at, title, body) VALUES(?, ?, ?, ?)", id, at, "✈️ O minútu nad tebou", `${what} priletí${dir2 ? " zo smeru " + dir2 : ""}. Pozri hore a zamávaj!`);
        return json({ok: true});
      }
      if (b.kind === "gift") {
        // 🎁 zajtrajšie prekvapenie po splnení prvého dňa
        this.sql.exec("INSERT OR REPLACE INTO reminders(id, at, title, body) VALUES(?, ?, ?, ?)", id, at, "🎁 Zamknutá kartička sa otvorila", "Otvor appku a pozri, aké vzácne lietadlo ti pribudlo. Keď mu zamávaš, kartička bude celá tvoja.");
        return json({ok: true});
      }
      if (b.kind === "tomorrow") {
        // 🔔 „Pripomeň mi zajtra“: typ, ktorý bol včera nad hráčom a kartičku nemá
        const what = cleanName(String(b.what || ""), 40) || "Lietadlo", hm = /^\d{1,2}:\d{2}$/.test(String(b.hm || "")) ? String(b.hm) : "";
        this.sql.exec("INSERT OR REPLACE INTO reminders(id, at, title, body) VALUES(?, ?, ?, ?)", id, at, "✈️ " + (hm ? "Dnes okolo " + hm : "Čoskoro") + " nad tebou", `Včera tu letel ${what} a jeho kartičku ešte nemáš. Otvor radar a zamávaj!`);
        return json({ok: true});
      }
      if (b.kind === "post") {
        // 📮 pohľadnica z cieľa: upozornenie, keď zamávané lietadlo pristane
        const dest = cleanName(String(b.dest || ""), 40) || "cieľa", call = String(b.call || "").replace(/[^A-Z0-9]/gi, "").slice(0, 10);
        // viac pohľadníc = jedno súhrnné upozornenie (pri neskoršom pristátí), nie séria správ
        const prev = this.sql.exec("SELECT at, title, body FROM reminders WHERE id=? AND title LIKE '📮%'", id).toArray();
        if (prev.length) {
          const cities = [];
          for (const r of prev) {
            const one = /^📮 Pohľadnica z mesta (.+)$/.exec(r.title), many = /pristáli v mestách: (.+?)\. Pozri/.exec(r.body);
            if (one) cities.push(one[1]); else if (many) cities.push(...many[1].split(", "));
          }
          if (!cities.includes(dest)) cities.push(dest);
          const last = Math.max(at, ...prev.map(r => r.at));
          for (const r of prev) this.sql.exec("DELETE FROM reminders WHERE id=? AND at=?", id, r.at);
          const shown = cities.slice(0, 5).join(", ") + (cities.length > 5 ? " a ďalších " + (cities.length - 5) : "");
          this.sql.exec("INSERT OR REPLACE INTO reminders(id, at, title, body) VALUES(?, ?, ?, ?)", id, last, `📮 Pohľadnice z ${cities.length} miest`,
            `Lietadlá, ktorým si zamával(a), pristáli v mestách: ${shown}. Pozri si pohľadnice v appke.`);
          return json({ok: true});
        }
        this.sql.exec("INSERT OR REPLACE INTO reminders(id, at, title, body) VALUES(?, ?, ?, ?)", id, at, `📮 Pohľadnica z mesta ${dest}`, `Lietadlo ${call || ""}, ktorému si zamával(a), práve pristálo. Pozri si pohľadnicu v appke.`);
        return json({ok: true});
      }
      this.sql.exec("INSERT OR REPLACE INTO reminders(id, at, title, body) VALUES(?, ?, ?, ?)", id, at, `🛰️ ${nm} o 5 minút nad tebou`, `Pozri na ${dir || "oblohu"}, vystúpi až ${mx}° nad obzor. Jasná „hviezda“, ktorá nebliká.`);
      return json({ok: true});
    }
    if (p === "/api/mywhy" && req.method === "POST") {
      // 🔎 moje posledné mávnutia a prečo (ne)boli overené – len vlastné dáta
      const b = await body(), id = cleanId(b.id);
      const rows = this.sql.exec("SELECT t, type, el, ok, why FROM wavewhy WHERE id=? ORDER BY t DESC LIMIT 10", id).toArray();
      const dd = this.row("SELECT town, k FROM idday WHERE day=? AND id=?", d, id);
      const nk = this.row("SELECT nick FROM nicks WHERE id=?", id), tc = (this.row("SELECT COUNT(*) AS c FROM typeseq WHERE id=?", id) || {c: 0}).c;
      const wl = (this.row("SELECT COUNT(*) AS c FROM wavelog WHERE id=? AND day=?", id, d) || {c: 0}).c;
      return json({rows, today: dd ? {town: dd.town, k: dd.k} : null, country, fairNow: country === "SK" || country === "CZ", nick: nk ? nk.nick : "", verified: tc, wavesToday: wl, asn: Number(req.headers.get("x-cc-asn") || 0)});
    }
    if (p === "/api/mycards" && req.method === "POST") {
      // ✓ ktoré moje kartičky sú overené serverom (+ poradie na Slovensku)
      const b = await body(), id = cleanId(b.id);
      const rows = this.sql.exec("SELECT type, seq FROM typeseq WHERE id=? LIMIT 500", id).toArray();
      // ✨ lesklé typy a 📅 edície – aby sa obnovili aj po preinštalovaní / pri chýbajúcej kartičke
      const sh = this.sql.exec("SELECT DISTINCT type FROM catches WHERE id=? AND shiny=1 AND type<>'' LIMIT 500", id).toArray().map(r => tAlias(r.type));
      const eds = this.sql.exec("SELECT ev, no, type FROM edcatch WHERE id=? LIMIT 100", id).toArray().map(r => [r.ev, (EVENTS.find(e => e.id === r.ev) || {}).n || r.ev, r.no, tAlias(r.type || "")]);
      return json({cards: rows.map(r => [tAlias(r.type), r.seq]), sh, ed: eds});
    }
    if (p === "/api/duelres" && req.method === "POST") {
      // ⚔️ výsledok súboja kartičiek pre vyzývateľa (v appke + upozornenie)
      const b = await body(), id = cleanId(b.id), to = String(b.to || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16), res = String(b.res || "").replace(/[^0-9:]/g, "").slice(0, 5);
      if (!to || !res || this.isKid(id) || !this.row("SELECT 1 AS x FROM ids WHERE pid=? AND COALESCE(kid,0)=0", to) || !this.rate("dres:" + id, 20, 86400e3)) return json({ok: false});
      const nk = (this.row("SELECT nick FROM nicks WHERE id=?", id) || {}).nick || "Kamarát";
      this.sql.exec("INSERT INTO duelres(pid, t, n, res, src) VALUES(?, ?, ?, ?, ?)", to, now, nk, res, id);
      const wid = (this.row("SELECT id FROM wavelog WHERE pid=? LIMIT 1", to) || {}).id;
      if (wid && this.row("SELECT 1 AS x FROM subs WHERE id=?", wid)) { const [a1, b1] = res.split(":").map(Number); this.notify(wid, "⚔️ " + nk + (a1 > b1 ? " ťa porazil(a) " : a1 < b1 ? " prehral(a) s tebou " : " remizoval(a) ") + res, "Súboj kartičiek – daj si odvetu!", "./", false, undefined, id); }
      return json({ok: true});
    }
    if (p === "/api/unsub" && req.method === "POST") {
      this.unsubscribePlayer(cleanId((await body()).id));
      return json({ok: true});
    }
    if (p === "/api/subopt" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id);
      if (!this.row("SELECT id FROM subs WHERE id=?", id)) return json({error: "subscription"}, 409);
      if (b.streak != null) this.sql.exec("UPDATE subs SET streak=? WHERE id=?", b.streak ? 1 : 0, id);
      if (b.leg != null) this.sql.exec("UPDATE subs SET leg=? WHERE id=?", b.leg ? 1 : 0, id);
      if (b.nt != null) this.sql.exec("UPDATE subs SET nt=? WHERE id=?", b.nt ? 1 : 0, id);
      if (b.wk != null) this.sql.exec("UPDATE subs SET wk=? WHERE id=?", b.wk ? 1 : 0, id);
      if (b.hunt != null) this.sql.exec("UPDATE subs SET hunt=? WHERE id=?", b.hunt ? 1 : 0, id);
      if (b.am != null) this.sql.exec("UPDATE subs SET am=? WHERE id=?", b.am ? 1 : 0, id);
      if (b.ov != null) this.sql.exec("UPDATE subs SET ov=? WHERE id=?", b.ov ? 1 : 0, id);
      if (b.lang === "cs" || b.lang === "sk") this.sql.exec("UPDATE subs SET lang=? WHERE id=?", b.lang, id);
      if (Array.isArray(b.have)) this.sql.exec("UPDATE subs SET have=? WHERE id=?", cleanHave(b.have), id);
      return json({ok: true});
    }
    if (p === "/api/gift" && req.method === "POST") {
      // 🎁 daruj kópiu: len z overených duplikátov, len bežné/nezvyčajné, max 3 denne
      const b = await body(), id = cleanId(b.id), ty = tAlias(String(b.type || "").replace(/[^A-Z0-9]/gi, "").slice(0, 6).toUpperCase());
      if (this.isKid(id)) return json({error: "kid"}, 403);
      if (!ty || !["c", "u"].includes(tierOf(ty))) return json({error: "tier"}, 400);
      const acct = this.row("SELECT t FROM ids WHERE id=?", id);
      if (!acct || now - acct.t < 7 * 86400e3) return json({error: "new"}, 403);
      const have = (this.row("SELECT COUNT(*) AS c FROM catches WHERE id=? AND type=? AND ok=1", id, ty) || {c: 0}).c;
      const given = (this.row("SELECT COUNT(*) AS c FROM gifts WHERE id=? AND type=?", id, ty) || {c: 0}).c;
      if (have - 1 - given < 1) return json({error: "dup"}, 400);
      if (!this.rate("gift:" + id, 3, 86400e3)) return json({error: "rate"}, 429);
      const code = b64u(crypto.getRandomValues(new Uint8Array(6))).replace(/[^A-Za-z0-9]/g, "").slice(0, 8);
      this.sql.exec("INSERT INTO gifts(code, id, type, t) VALUES(?, ?, ?, ?)", code, id, ty, now);
      const gl = this.row("SELECT n FROM rl WHERE k=?", "gift:" + id);
      return json({code, left: gl ? Math.max(0, 3 - (gl.n | 0)) : null});
    }
    if (p === "/api/giftclaim" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), code = String(b.code || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 8);
      if (this.isKid(id)) return json({error: "kid"}, 403);
      const g = this.row("SELECT * FROM gifts WHERE code=?", code);
      if (!g || g.used || now - g.t > 14 * 86400e3) return json({error: "gone"}, 410);
      if (g.id === id) return json({error: "self"}, 400);
      if (!this.rate("gclaim:" + id, 5, 86400e3)) return json({error: "rate"}, 429);
      this.sql.exec("UPDATE gifts SET used=? WHERE code=?", id, code);
      const nk = this.row("SELECT x.nick, i.kid FROM nicks x LEFT JOIN ids i ON i.id = x.id WHERE x.id=?", g.id);
      return json({type: g.type, from: nk && !nk.kid && nk.nick ? nk.nick : "Kamarát"});
    }
    if (p === "/api/sub" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id);
      let host = ""; try { host = new URL(b.sub && b.sub.endpoint).hostname; } catch (e) {}
      if (id.length < 8 || !host || !/^https:\/\//.test(b.sub.endpoint) || !PUSH_HOSTS.some(h => host === h || host.endsWith("." + h))) return json({error: "bad"}, 400);
      if (!this.rate("sub:" + iph, 300, 86400e3)) return json({error: "rate"}, 429);
      if (this.isKid(id)) return json({error: "kid"}, 403); // detský režim: žiadne upozornenia (ani keď je na rodinnom mobile push zapnutý)
      if (b.keep && !this.row("SELECT id FROM subs WHERE id=?", id)) return json({error: "subscription"}, 409);
      if (b.keep) { this.sql.exec("UPDATE subs SET sub=?, t=? WHERE id=?", JSON.stringify({endpoint: b.sub.endpoint}).slice(0, 1000), now, id); return json({ok: true}); }
      this.sql.exec("INSERT INTO subs(id, sub, lat, lon, k, moment, t) VALUES(?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET sub=excluded.sub, lat=excluded.lat, lon=excluded.lon, k=excluded.k, moment=excluded.moment, t=excluded.t",
        id, JSON.stringify({endpoint: b.sub.endpoint}).slice(0, 1000), round2(b.lat), round2(b.lon), krajOf(num(b.lat), num(b.lon)), b.moment ? 1 : 0, now);
      if (b.streak != null) this.sql.exec("UPDATE subs SET streak=? WHERE id=?", b.streak ? 1 : 0, id);
      if (b.leg != null) this.sql.exec("UPDATE subs SET leg=? WHERE id=?", b.leg ? 1 : 0, id);
      if (b.nt != null) this.sql.exec("UPDATE subs SET nt=? WHERE id=?", b.nt ? 1 : 0, id);
      if (b.wk != null) this.sql.exec("UPDATE subs SET wk=? WHERE id=?", b.wk ? 1 : 0, id);
      if (b.hunt != null) this.sql.exec("UPDATE subs SET hunt=? WHERE id=?", b.hunt ? 1 : 0, id);
      if (b.am != null) this.sql.exec("UPDATE subs SET am=? WHERE id=?", b.am ? 1 : 0, id);
      if (b.ov != null) this.sql.exec("UPDATE subs SET ov=? WHERE id=?", b.ov ? 1 : 0, id);
      if (b.lang === "cs" || b.lang === "sk") this.sql.exec("UPDATE subs SET lang=? WHERE id=?", b.lang, id);
      if (Array.isArray(b.have)) this.sql.exec("UPDATE subs SET have=? WHERE id=?", cleanHave(b.have), id);
      // rodinné profily na jednom mobile: jeden prehliadač = jeden odber (inak chodia upozornenia 2–3×)
      this.sql.exec("DELETE FROM subs WHERE sub=? AND id<>?", JSON.stringify({endpoint: b.sub.endpoint}).slice(0, 1000), id);
      return json({ok: true});
    }
    if (p === "/api/subset" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id);
      if ("moment" in b) {
        if (!this.row("SELECT id FROM subs WHERE id=?", id)) return json({error: "subscription"}, 409);
        this.sql.exec("UPDATE subs SET moment=? WHERE id=?", b.moment ? 1 : 0, id);
      }
      if (b.lat != null) this.sql.exec("UPDATE subs SET lat=?, lon=? WHERE id=?", round2(b.lat), round2(b.lon), id);
      return json({ok: true});
    }
    if (p === "/api/track" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), cs = cleanCs(b.cs);
      if (id.length < 8) return json({error: "bad"}, 400);
      if (!cs || b.off) { this.sql.exec("DELETE FROM tracks WHERE id=?" + (cs ? " AND cs=?" : ""), ...(cs ? [id, cs] : [id])); return json({ok: true}); }
      if (this.isKid(id)) return json({error: "kid"}, 403);
      if ((this.row("SELECT COUNT(*) AS c FROM tracks WHERE id=? AND cs<>?", id, cs) || {c: 0}).c >= 5) return json({error: "limit"}, 429);
      if (!/^[A-Z]{2,3}[0-9][0-9A-Z]{0,4}$|^[A-Z0-9]{3,8}$/.test(cs) || !this.rate("trk:" + iph, 400, 86400e3)) return json({error: "limit"}, 429);
      this.sql.exec("INSERT INTO tracks(id, cs, label, lat, lon, notified, t) VALUES(?, ?, ?, ?, ?, 0, ?) ON CONFLICT(id, cs) DO UPDATE SET label=excluded.label, lat=excluded.lat, lon=excluded.lon, notified=0, t=excluded.t",
        id, cs, cleanName(b.label, 30) || "", round2(b.lat), round2(b.lon), now);
      return json({ok: true});
    }
    if (p === "/api/msg") {
      const mid = cleanId(qp("id"));
      const allowed = await this.authed(mid, qp("tok"));
      if (B.inbox || Array.isArray(B.ack)) {
        if (!allowed) return json({error: "auth"}, 401);
        if (Array.isArray(B.ack)) {
          for (const id of B.ack.slice(0, 40)) {
            if (!Number.isSafeInteger(id) || !this.row("SELECT 1 AS x FROM queue WHERE id=? AND qid=? AND (sent=1 OR sending=1)", mid, id)) continue;
            this.sql.exec("DELETE FROM queue WHERE qid=?", id);
            this.bump("push_displayed");
          }
          return json({ok: true});
        }
        const messages = this.sql.exec("SELECT qid, title, body, url, expires FROM queue WHERE id=? AND (sent=1 OR sending=1) AND expires>? ORDER BY qid LIMIT 40", mid, now).toArray();
        return json({messages});
      }
      const m = allowed ? this.row("SELECT title, body, url FROM msgs WHERE id=? AND t>?", mid, now - 15 * 60e3) : null;
      const fb = {title: "✈️ Nad tebou sa niečo deje", body: "Ťukni a pozri, čo to letí.", url: "./"};
      if (!m && this.row("SELECT lang FROM subs WHERE id=?", mid)?.lang === "cs") { fb.title = pushCs(fb.title); fb.body = pushCs(fb.body); }
      return json(m || fb);
    }
    if (p === "/api/moment" && req.method === "POST") {
      const b = await body(), id = cleanId(b.id), m = this.moment(d);
      if (id.length >= 8 && now >= m.start && now < m.start + MOMENT_MS + 60e3) {
        const was = !!this.row("SELECT 1 AS x FROM momentby WHERE day=? AND id=?", d, id);
        if (!was) { this.sql.exec("INSERT INTO momentby(day, id) VALUES(?, ?)", d, id); this.sql.exec("UPDATE moments SET n = n + 1 WHERE day=?", d); }
      }
      const joined = !!this.row("SELECT 1 AS x FROM momentby WHERE day=? AND id=?", d, id);
      return json({ok: true, joined, n: (this.row("SELECT n FROM moments WHERE day=?", d) || {n: 0}).n});
    }
    if (p === "/api/sky") {
      if (!this.rate("sky:" + iph, 2000, 60e3)) { this.bump("429:sky"); return json({error: "rate"}, 429); }
      const candidate=cleanId(qp("id")),okId=await this.authed(candidate,qp("tok"));
      let id=okId&&this.row("SELECT 1 AS x FROM ids WHERE id=?",candidate)?candidate:"";
      const sla = num(qp("lat")), slo = num(qp("lon"));
      const k = sla != null && (country === "SK" || country === "CZ") && !ipFar(sla, slo) ? krajOf(sla, slo) : "XX";
      if (id.length >= 8) { const pr = this.row("SELECT t FROM pres WHERE id=?", id); if (!pr || now - pr.t > 60e3) { this.sql.exec("INSERT INTO pres(id, t, k) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET t = excluded.t, k = excluded.k", id, now, k); this.sql.exec("INSERT OR IGNORE INTO seen(day, id) VALUES(?, ?)", d, id); this.sql.exec("UPDATE ids SET ls=? WHERE id=?", d, id); } }
      const G = this.snap(d, now);
      const mission = this.weeklyMission(now, id);
      // šetriaci režim (vypínač v /admin): len spoločné údaje, žiadne osobné dotazy
      if (this.flags().social === "min") {
        // aj v šetriacom režime: počet pozvaných a výhra starostu (2 lacné dotazy podľa kľúča) – inak by sa nepripísali odznaky
        const pidM = id ? await this.pid(id) : "", prevM = new Date(new Date(d + "T12:00:00Z").setUTCDate(0)).toISOString().slice(0, 7);
        const myInvites = pidM ? (this.row("SELECT n FROM refs WHERE pid=?", pidM) || {n: 0}).n : 0, myInvitesOk = pidM ? this.refOk(pidM) : 0, myMentor = pidM ? this.mentor(pidM) : null;
        const won = id.length >= 8 ? (this.row("SELECT town FROM mayorhof WHERE id=? AND m=?", id, prevM) || {}).town || "" : "";
        return json({...G, mission, teamsTop: G.teamsTop.map(r => ({name: r.name, n: r.n})), planes: {}, friends: {}, now, mailsIn: [], mailsOut: [], mailOn: {}, myTeam: null, myInvites, myInvitesOk, myMentor, goldMine: 0, mayor: won ? {won} : null, flags: this.flags()});
      }
      const hexes = (qp("hexes") || "").split(",").map(cleanHex).filter(Boolean).slice(0, 25);
      // čo hráč práve vidí na oblohe (pamäť pár minút) – liga verí mávnutiu nového účtu, len ak to lietadlo naozaj videl
      if (id && hexes.length) { this.seenBy = this.seenBy || new Map(); this.seenBy.set(id, {t: now, h: new Set(hexes)}); if (this.seenBy.size > 20000) this.seenBy.clear(); }
      let myPid = id ? await this.pid(id) : "";
      if(id&&!this.row("SELECT 1 AS x FROM ids WHERE id=?",id)){id="";myPid=""}
      const friendIds = myPid ? this.sql.exec("SELECT b FROM friends WHERE a=? LIMIT 50", myPid).toArray().map(r => r.b) : [];
      const planes = {}, friends = {};
      if (hexes.length) for (const r of this.sql.exec(`SELECT hex, emoji, n FROM waves WHERE day=? AND hex IN (${hexes.map(() => "?").join(",")})`, d, ...hexes).toArray()) { const pl = planes[r.hex] || (planes[r.hex] = {total: 0, emoji: {}}); pl.emoji[r.emoji] = r.n; pl.total += r.n; }
      for (const h of hexes) {
        if (friendIds.length) {
          const fr = this.sql.exec(`SELECT w.id, n.nick FROM wavelog w LEFT JOIN nicks n ON n.id = w.id WHERE w.day = ? AND w.hex = ? AND w.pid IN (${friendIds.map(() => "?").join(",")})`, d, h, ...friendIds).toArray();
          if (fr.length) friends[h] = fr.map(r => ({n: r.nick || "Kamoš", ...this.adm(r.id)}));
        }
      }
      // pošta: doruč pozdravy z lietadiel, ktoré sú práve nad mnou
      const myTown = k !== "XX" ? townOf(sla, slo) : "", mailsIn = [], mailOn = {};
      if (hexes.length) {
        const ph = hexes.map(() => "?").join(",");
        for (const r of this.sql.exec(`SELECT hex, COUNT(*) AS c FROM mails WHERE day=? AND hex IN (${ph}) GROUP BY hex`, d, ...hexes).toArray()) mailOn[r.hex] = r.c;
        if (id.length >= 8 && sla != null && !this.isKid(id)) {
          const cand = this.sql.exec(`SELECT * FROM mails m WHERE m.day=? AND m.hex IN (${ph}) AND m.id<>? AND (m.town<>? OR m.town='' OR ?='') AND m.t < ? AND NOT EXISTS (SELECT 1 FROM maildel x WHERE x.mid=m.mid AND x.id=?) ORDER BY m.t DESC LIMIT 2`, d, ...hexes, id, myTown, myTown, now - 60e3, id).toArray();
          for (const m of cand) {
            if (m.town && myTown && m.town === myTown) continue;
            this.sql.exec("INSERT OR IGNORE INTO maildel(mid, id) VALUES(?, ?)", m.mid, id);
            this.sql.exec("UPDATE mails SET delivered = delivered + 1 WHERE mid=?", m.mid);
            this.sql.exec("INSERT INTO maildeliv(mid, town, k, t, recipient) VALUES(?, ?, ?, ?, ?)", m.mid, myTown, k, now,id);
            mailsIn.push({nick: m.nick || "Niekto", ...(m.nick ? this.adm(m.id) : {}), town: "", k: m.k, msg: m.msg, emoji: m.emoji, hex: m.hex, mid: m.mid, txt: m.rep ? "" : (m.txt || "")});
          }
        }
      }
      let mailsOut = [];
      if (id.length >= 8) {
        mailsOut = this.sql.exec("SELECT md.rowid AS rid, md.town, md.k, m.msg FROM maildeliv md JOIN mails m ON m.mid = md.mid WHERE m.id=? AND md.seen=0 ORDER BY md.t LIMIT 5", id).toArray();
        for (const r of mailsOut) this.sql.exec("UPDATE maildeliv SET seen=1 WHERE rowid=?", r.rid);
        mailsOut = mailsOut.map(r => ({town: r.town, k: r.k, msg: r.msg}));
      }
      const wk = this.week(), mt = id.length >= 8 ? this.row("SELECT code FROM tmembers WHERE id=?", id) : null;
      const teamsTop = G.teamsTop.map(r => ({name: r.name, n: r.n, me: !!(mt && mt.code === r.code)}));
      let myTeam = null;
      if (mt) {
        const t = this.row("SELECT * FROM teams WHERE code=?", mt.code);
        if (t) {
          const n = (this.row("SELECT n FROM tweek WHERE code=? AND wk=?", t.code, wk) || {n: 0}).n;
          const rank = (this.row("SELECT COUNT(*) AS c FROM tweek WHERE wk=? AND n > ?", wk, n) || {c: 0}).c + 1;
          const cnt = (this.row("SELECT COUNT(*) AS c FROM tmembers WHERE code=?", t.code) || {c: 0}).c;
          myTeam = {code: t.code, name: t.name, n, rank, members: [], count: cnt};
        }
      }
      const myInvites = myPid ? (this.row("SELECT n FROM refs WHERE pid=?", myPid) || {n: 0}).n : 0, myInvitesOk = myPid ? this.refOk(myPid) : 0, myMentor = myPid ? this.mentor(myPid) : null;
      const gw = id ? this.row("SELECT g.seq FROM golden g JOIN gcand c ON c.day = g.day AND c.seq = g.seq AND c.id = ? WHERE g.day=? AND g.state=1 AND g.crew >= 20 ORDER BY g.seq DESC LIMIT 1", id, d) : null;
      const goldIn = id && G.golden && G.golden.state === 0 ? !!this.row("SELECT 1 AS x FROM gcand WHERE day=? AND seq=? AND id=?", d, G.golden.seq, id) : false;
      // 🏛️ Starosta oblohy: najaktívnejší spotter mesta v tomto mesiaci (len overené mávnutia do líg, deti bez mena)
      let mayor = null;
      const mTown = (id.length >= 8 && (this.row("SELECT town FROM idday WHERE day=? AND id=?", d, id) || {}).town) || myTown;
      if (mTown) {
        const mc = this.mayorC || (this.mayorC = new Map()), c = mc.get(mTown);
        let top = c && now - c.t < 60e3 ? c.v : null;
        if (!top) {
          top = this.sql.exec("SELECT d.id, d.n, x.nick, i.kid FROM mayorm d LEFT JOIN nicks x ON x.id = d.id LEFT JOIN ids i ON i.id = d.id WHERE d.m=? AND d.town=? ORDER BY d.n DESC LIMIT 1", d.slice(0, 7), mTown).toArray()[0] || null;
          if (mc.size > 3000) mc.clear(); mc.set(mTown, {t: now, v: top});
        }
        const mine = id.length >= 8 ? (this.row("SELECT n FROM mayorm WHERE m=? AND town=? AND id=?", d.slice(0, 7), mTown, id) || {n: 0}).n || 0 : 0;
        const prevM = new Date(new Date(d + "T12:00:00Z").setUTCDate(0)).toISOString().slice(0, 7), hof = this.row("SELECT nick, n, id FROM mayorhof WHERE m=? AND town=?", prevM, mTown);
        mayor = {town: mTown, nick: top && top.n > 0 ? (top.kid || !top.nick ? "Spotter" : top.nick) : "", ...(top && top.n > 0 ? this.adm(top.id) : {}), n: top ? top.n || 0 : 0, me: !!(top && top.id === id && top.n > 0), mine,
          prev: hof ? {nick: hof.nick, ...this.adm(hof.id), n: hof.n, me: hof.id === id} : null, won: id.length >= 8 ? (this.row("SELECT town FROM mayorhof WHERE id=? AND m=?", id, prevM) || {}).town || "" : "",
          left: Math.max(0, new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate() - +d.slice(8, 10))};
      }
      let duelIn = [];
      if (myPid) { duelIn = this.sql.exec("SELECT n, res, t FROM duelres WHERE pid=? AND t > ? ORDER BY t DESC LIMIT 5", myPid, now - 3 * 86400e3).toArray(); if (duelIn.length) this.sql.exec("DELETE FROM duelres WHERE pid=?", myPid); }
      // 🏡 adoptovaná obec: dnešné a týždenné mávnutia (podľa mesta prvého mávnutia dňa)
      let adopt = null; const ad = cleanName(qp("ad") || "", 40);
      if (ad) { const wk = this.week(now); adopt = {town: ad, d: (this.row("SELECT n FROM towns WHERE day=? AND town=?", d, ad) || {n: 0}).n || 0, w: (this.row("SELECT SUM(n) AS s FROM towns WHERE day >= ? AND town=?", wk, ad) || {s: 0}).s || 0}; }
      const hid = id.length >= 8 ? this.row("SELECT name, appeal FROM hidden WHERE id=?", id) : null;
      return json({...G, mission, planes, friends, now, relay: this.relayCards(id, now), mailsIn, mailsOut, mailOn, teamsTop, myTeam, myInvites, myInvitesOk, myMentor, goldMine: gw ? gw.seq : 0, goldIn, mayor, duelIn, adopt, ...(id.length >= 8 && this.adm(id).adm ? {staff: 1} : {}), myHidden: hid ? {name: hid.name, appeal: hid.appeal | 0} : null, flags: this.flags()});
    }
    return json({error: "not found"}, 404);
  }
}

function adminPage(asScript = false) {
  const html = `<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Čo to letí? – správa</title>
<style>
:root{--bg:#0b1020;--card:#151c33;--line:#ffffff1f;--mut:#aeb8d6;--acc:#6dffc7;--gold:#ffcf4f;--bad:#ff8a9a}
*{box-sizing:border-box}body{font:15px/1.45 system-ui,-apple-system,sans-serif;background:var(--bg);color:#fff;margin:0;padding:16px 14px 60px;max-width:1100px;margin-inline:auto}
input,button,select,textarea{font:inherit;padding:11px 12px;border-radius:12px;border:0;margin:4px 0;width:100%}button{background:var(--acc);color:#06281c;font-weight:700;cursor:pointer}button.ghost{background:#ffffff14;color:#fff}
pre{white-space:pre-wrap;background:#ffffff14;padding:12px;border-radius:12px;font-size:13px}label{display:block;margin-top:10px}
h1{font-size:22px;margin:4px 0 12px}h2{font-size:18px;margin:26px 0 8px}h3{font-size:15px;margin:18px 0 6px;color:var(--mut);font-weight:600}
.bar{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center}.row{display:flex;gap:8px;flex-wrap:wrap}.row>*{flex:1 1 140px}
.row>.seg{flex:1 1 100%}.seg{display:flex;background:#ffffff14;border-radius:12px;padding:3px;gap:3px}.seg button{flex:1;white-space:nowrap;margin:0;padding:8px 6px;background:transparent;color:#fff}.seg button[aria-pressed=true]{background:var(--acc);color:#06281c}
nav.tabs{position:sticky;top:0;z-index:2;background:var(--bg);display:flex;gap:6px;overflow-x:auto;padding:10px 0;margin:10px 0 0;scrollbar-width:none}nav.tabs a{flex:none;color:#fff;text-decoration:none;background:#ffffff14;padding:7px 12px;border-radius:99px;font-size:14px}
.kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px 12px}.kpi b{display:block;font-size:24px;line-height:1.15;margin-top:2px}.kpi small{color:var(--mut);display:block;font-size:12px;margin-top:3px}
.tbl{overflow-x:auto;border:1px solid var(--line);border-radius:12px;margin:6px 0}table{border-collapse:collapse;width:100%;font-size:13px;font-variant-numeric:tabular-nums}th,td{padding:7px 9px;text-align:right;border-bottom:1px solid var(--line);white-space:nowrap}th{position:sticky;top:0;background:var(--card);color:var(--mut);font-weight:600}th:first-child,td:first-child{text-align:left;position:sticky;left:0;background:var(--card)}
.chart{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:8px 0}.chart h3{margin:2px 0 8px}.chart svg{width:100%;display:block}
.hbar{display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:8px;align-items:center;font-size:13px;margin:3px 0}.hbar i{display:block;height:10px;border-radius:5px;background:var(--acc)}.hbar span{color:var(--mut);text-align:right;font-variant-numeric:tabular-nums}
.ins{list-style:none;background:#1c2a24;border:1px solid #6dffc744;border-radius:14px;padding:10px 14px;margin:0 0 10px}.ins li{margin:5px 0}.ins li.warn{color:#ffd9a8}.note{color:var(--mut);font-size:13px}
#statsStatus:empty,#o:empty{display:none}
.pic{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;background:var(--card);border:1px solid var(--line);border-left:4px solid var(--line);border-radius:12px;padding:10px 12px;margin:6px 0}.pic.ok{border-left-color:var(--acc)}.pic.warn{border-left-color:var(--gold)}.pic.bad{border-left-color:var(--bad)}.pic small{display:block;color:var(--mut);font-size:13px;margin-top:2px}.pic .pv{text-align:right}.pic .pv strong{font-size:22px;font-variant-numeric:tabular-nums}.pic .pi{font-size:20px}#picSum{font-weight:600}
.live{background:linear-gradient(180deg,#1b2547,#151c33);border:1px solid #6dffc744;border-radius:16px;padding:12px;margin:12px 0}.live h2{margin:0 0 8px;display:flex;align-items:center;gap:8px}.live h2 small{color:var(--mut);font-size:12px;font-weight:400;margin-left:auto}
.dot{width:10px;height:10px;border-radius:50%;background:#ff4f6d;display:inline-block;animation:pulse 1.6s infinite}@keyframes pulse{50%{opacity:.25}}
.big{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 8px}.big .kpi b{font-size:30px}
.feed{list-style:none;padding:0;margin:4px 0}.feed li{display:grid;grid-template-columns:46px 1fr auto;gap:8px;padding:7px 0;border-bottom:1px solid var(--line);font-size:14px}.feed li span{color:var(--mut);font-variant-numeric:tabular-nums}.feed li em{font-style:normal;color:var(--mut);font-size:12px}.feed li.ok b{color:var(--acc)}.feed li.rare b{color:var(--gold)}details.raw summary{cursor:pointer;color:var(--mut);padding:10px 0}
:root{color-scheme:dark;--bg:#0b1528;--card:#15233a;--line:#364761;--mut:#b8c6df;--acc:#85f3cb}
html{scroll-padding-top:4.5rem}body{max-width:1260px;padding:clamp(12px,3vw,34px);padding-bottom:64px;background:radial-gradient(ellipse at 70% 0%,#1d3554,transparent 58rem),var(--bg);color:#f3f7ff}
[hidden]{display:none!important}:focus-visible{outline:2px solid #ffcf74;outline-offset:3px}
.hero{padding:clamp(16px,4vw,36px);border:1px solid var(--line);border-radius:24px;background:linear-gradient(125deg,#203954,#132138 78%);margin-bottom:20px}
.hero p{margin:6px 0;color:var(--mut);max-width:48rem}.eyebrow{font-size:.76rem;letter-spacing:.14em;text-transform:uppercase;font-weight:750;color:var(--acc)}
.hero h1{font-size:clamp(2rem,6vw,3.8rem);letter-spacing:-.04em;line-height:1.04;margin:8px 0}.toolbar{background:#101d31;border:1px solid var(--line);padding:16px;border-radius:20px}
.toolbar label{margin:0}.bar{grid-template-columns:minmax(0,1fr) auto}.bar input{min-width:0;background:#0b1528;border:1px solid var(--line)}.bar button{min-height:44px}
.row>.seg{flex:2 1 270px}button:disabled{opacity:.55;cursor:default}
nav.tabs{background:#0b1528ee;padding:10px 0;border-bottom:1px solid var(--line);margin:0 0 16px}nav.tabs a{min-height:44px;display:inline-flex;align-items:center;font-weight:620}
section.panel,details.controls{margin:16px 0;padding:clamp(12px,2.4vw,24px);background:#101d31;border:1px solid var(--line);border-radius:20px;min-width:0}
.panel>h2{font-size:clamp(1.2rem,2.4vw,1.55rem);margin:0 0 8px;letter-spacing:-.02em}.panel>p{margin-top:0}
.metric-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,185px),1fr));gap:10px;margin-bottom:12px}
.metric{min-width:0;padding:14px;border:1px solid var(--line);border-radius:14px;background:linear-gradient(135deg,#203954,#142238)}
.metric b{display:block;color:var(--acc);font-size:clamp(1.7rem,4vw,2.6rem);font-variant-numeric:tabular-nums;line-height:1.1;margin:7px 0}.metric small{display:block;color:var(--mut)}
.kpis{grid-template-columns:repeat(auto-fit,minmax(min(100%,128px),1fr))}.kpi b{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.chart-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:8px}.chart-grid>div{min-width:0}.chart{margin:0;padding:12px}.chart h3{color:#e6eeff}
.hbar{grid-template-columns:minmax(82px,45%) minmax(0,1fr) auto;overflow-wrap:anywhere}.hbar i{background:linear-gradient(90deg,#4ebda0,var(--acc))}
.ins{background:#182b31;margin:8px 0 12px}.ins:empty{display:none}.tbl:focus-visible{outline-offset:0}
details.controls>summary{font-size:1.1rem;font-weight:700;cursor:pointer}details.controls[open]>summary{margin-bottom:12px}
@media(max-width:720px){.chart-grid{grid-template-columns:minmax(0,1fr)}.metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.big .kpi b{font-size:23px}.feed li{grid-template-columns:42px minmax(0,1fr) auto}}
@media(max-width:380px){.metric-grid{grid-template-columns:minmax(0,1fr)}.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.dot{animation:none}}
</style></head>
<body><header class="hero"><span class="eyebrow">Čo to letí? · správa hry</span><h1>Štatistiky oblohy</h1><p>Prvý úspech, návraty a zdravie hry na jednom mieste. Časy sú v časovom pásme Bratislavy.</p></header>
<section class="toolbar" aria-label="Prístup, obdobie a export"><label for="k">Správcovský kľúč</label>
<div class="bar"><input id="k" type="password" placeholder="ADMIN_KEY" autocomplete="current-password"><button id="s" type="button">Načítať prehľad</button></div>
<div class="row"><div class="seg" id="range" role="group" aria-label="Obdobie"><button data-r="7">7 dní</button><button data-r="30" aria-pressed="true">30 dní</button><button data-r="90">90 dní</button><button data-r="365">rok</button></div>
<button id="csv" class="ghost" disabled>⬇️ Stiahnuť CSV</button><button id="csvShare" class="ghost" disabled>📤 Poslať CSV</button></div>
<p id="statsStatus" role="status">Zadaj kľúč a načítaj štatistiky.</p></section><main>
<section id="stats" hidden aria-label="Štatistiky">
<nav class="tabs"><a href="#t-pic">Obraz hry</a><a href="#t-sum">Prehľad</a><a href="#live">Naživo</a><a href="#t-players">Hráči</a><a href="#t-behav">Správanie</a><a href="#t-content">Obsah</a><a href="#t-feat">Funkcie</a><a href="#t-tech">Technika</a><a href="#t-days">Po dňoch</a><a href="#t-admin">Nastavenia</a></nav>
<p class="note" id="gen"></p>
<section class="panel" id="t-pic"><h2>🧭 Obraz hry</h2><p class="note">Odpovede na hlavné otázky za posledných 7 dní. Šípka porovnáva s predchádzajúcimi 7 dňami. ✅ v poriadku · ⚠️ pozor · ❌ problém · ℹ️ informácia.</p><p id="picSum"></p><div id="picture"></div></section>
<section class="panel" id="t-sum"><h2>Prehľad</h2><div class="metric-grid" id="heroMetrics"></div><ul class="ins" id="insights"></ul><div id="sumCharts" class="chart-grid"></div><details><summary>Všetky ukazovatele</summary><div class="kpis" id="kpis"></div></details></section>
<section id="live" class="live panel" hidden aria-label="Naživo"><h2><i class="dot" aria-hidden="true"></i>Naživo <small id="liveAt"></small></h2>
<div class="big" id="liveNow"></div><div class="kpis" id="liveKpis"></div><div id="liveChart"></div>
<h3>Posledné mávnutia dnes</h3><ul class="feed" id="liveFeed"></ul><p class="note">Obnovuje sa každých 20 sekúnd v otvorenom prehľade. Bez mien a ID hráčov, len kraj.</p></section>
<section class="panel" id="t-players"><h2>Hráči a návratnosť</h2><p class="note">Registrácie sú zoskupené po 7 dňoch. Každé okno ráta len hráčov s úplným obdobím pozorovania. D1 je nasledujúci kalendárny deň; ďalšie stĺpce ukazujú aspoň jeden návrat v danom okne. „–“ znamená, že nie je koho vyhodnotiť.</p><div id="cohorts"></div><div id="segments" class="chart-grid"></div></section>
<section class="panel" id="t-behav"><h2>Správanie</h2><div id="behav" class="chart-grid"></div></section>
<section class="panel" id="t-content"><h2>Obsah</h2><div id="content" class="chart-grid"></div></section>
<section class="panel" id="t-feat"><h2>Funkcie a zariadenia</h2><p class="note">Jedno zariadenie sa ráta najviac raz za deň a funkciu, ale za týždeň môže prispieť viackrát. Niektoré počty znamenajú otvorenie či pokus, nie úspech. Liga a Atlas Slovenska sa začínajú rátať od v176 po zobrazení obsahu alebo potvrdeného prázdneho stavu. Predchádzajúce merania o nich nič nehovoria.</p><div id="feat" class="chart-grid"></div>
<h3>Denník od v179</h3><p class="note">Súčet za 7 kalendárnych dní vrátane dneška. Počty sú dni zariadení. Pomer sa nezobrazí bez základu alebo ak je počet vyšší než základ. Vytvorenie náhľadu nie je potvrdenie odoslania.</p><div id="journalMetrics"></div>
<h3>Obloha od v180</h3><p class="note">Prvý stav a výsledky za 7 kalendárnych dní vrátane dneška. Počítame dni zariadení, nie hráčov ani všetky pokusy. V priebehu jedného dňa môže zariadenie zaznamenať viac druhov výsledku, podiely sa preto nesčítavajú.</p><div id="radarUsage"></div>
<h3>Hangár</h3><p class="note" id="hangarWindow"></p><p class="note">Podľa vybraného obdobia: dni zariadení, nie unikátni hráči ani návratnosť. Základ je viditeľná kartička, skratka alebo priamo použitý prvok. Podiel bez základu alebo pri vyššom počte než základe nezobrazujeme.</p><div id="hangarUsage"></div>
<h3>Zberateľské cesty</h3><p class="note" id="collectorWindow"></p><p class="note">Dni zariadení, nie hráči ani počet kartičiek. Páry sa rátajú v rovnaký bratislavský deň. Neskoršie odhalenia uvádzame samostatne, bez započítania do podielu. Dnešok nie je uzavretý.</p><div id="collectorUsage"></div></section>
<section class="panel" id="t-tech"><h2>Technika</h2><div id="tech" class="chart-grid"></div></section>
<section class="panel" id="t-days"><h2>Po dňoch</h2><p class="note">Dnešok ešte nie je uzavretý. CSV obsahuje aj technické počítadlá.</p><div id="daysTbl"></div><details class="raw"><summary>Technické údaje (JSON)</summary><pre id="statsRaw"></pre></details></section>
</section>
<details id="t-admin" class="controls"><summary>Nastavenia a údržba</summary>
<section class="panel" aria-labelledby="erasePlayerTitle">
<h2 id="erasePlayerTitle">Zmazať jeden hráčsky účet</h2>
<p class="note">Nájdi hráča podľa presného verejného ID alebo pripojeného e-mailu. Radšej over ID priamo s hráčom. Prezývka sama nestačí. Výmaz sa týka iba vybraného účtu na serveri, nie všetkých hráčov ani kópií na zariadeniach. <a href="/privacy.html" style="color:var(--acc)">Súkromie a retencia</a></p>
<form id="erasePlayerLookup"><label for="erasePlayerTarget">Verejné ID hráča alebo e-mail</label>
<input id="erasePlayerTarget" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="254" required>
<button id="erasePlayerPrepare" type="submit" class="ghost">Nájsť účet a skontrolovať</button></form>
<p id="erasePlayerStatus" role="status"></p>
<form id="erasePlayerReview" hidden><pre id="erasePlayerInfo"></pre><label for="erasePlayerConfirm" id="erasePlayerLabel"></label>
<input id="erasePlayerConfirm" type="text" autocomplete="off" spellcheck="false" maxlength="23" required>
<div class="row"><button id="erasePlayerCancel" type="button" class="ghost">Zrušiť</button><button type="submit" id="erasePlayerExecute" disabled style="background:#ff7183;color:#3a101a">Natrvalo zmazať tento účet</button></div>
</form>
</section>
<section class="panel" aria-labelledby="staffTitle">
<h2 id="staffTitle">Titul správcu hry</h2>
<p class="note">Vybraný účet bude mať pri prezývke titul Veliteľ veže a vlastnú farbu. Účet musí mať prezývku. Rovnakú prezývku si potom nikto iný nenastaví.</p>
<form id="staffForm"><label for="staffTarget">E-mail účtu alebo verejné ID</label>
<input id="staffTarget" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="254" required>
<div class="row"><button type="submit" id="staffSet">Dať titul</button><button type="button" id="staffClear" class="ghost">Odobrať titul</button></div></form>
<p id="staffStatus" role="status"></p>
</section>
<label>🎅 Santa push 24. 12.<select id="sp"><option value="1">zapnutý</option><option value="0">vypnutý</option></select></label>
<label>📅 Ráno v deň edície a 19. 12. o Santovi<select id="ep"><option value="1">zapnuté</option><option value="0">vypnuté</option></select></label><label>🌊 Nedeľná vlna<select id="sw"><option value="1">zapnutá</option><option value="0">vypnutá</option></select></label><label>🫡 Vojenské lety<select id="hm"><option value="0">zobraziť</option><option value="1">skryť (napäté obdobie)</option></select></label><label>🛟 Sociálne funkcie<select id="so"><option value="full">plné</option><option value="min">šetriaci režim</option></select></label>
<button id="f">💾 Uložiť vypínače</button>
<label for="missionGoal">Cieľ týždennej misie Slovenska (0 = vypnutá, -1 = automaticky podľa počtu hráčov)</label>
<p>Po začiatku týždňa zmena cieľa platí od ďalšieho pondelka. Nula misiu pozastaví ihneď.</p>
<input id="missionGoal" type="number" min="-1" max="1000000" step="1">
<button id="missionSave">Uložiť cieľ misie</button>
<p id="missionStatus" role="status"></p>
<section style="border:2px solid #f4a4a4;border-radius:14px;padding:12px;margin:20px 0;background:#4a1828">
<strong>⚠️ CELÁ HRA OD NULY – iba správca</strong>
<p>Nezvratne odstráni všetkých hráčov, ligy, overenia, kartičkové prvenstvá, históriu mávnutí a štatistiky. Zmena sa prejaví aj na starých zariadeniach po obnovení aplikácie. Predtým urob zálohu Durable Object databázy.</p>
<button id="wipePreview" style="background:#ffd9a8;color:#3b1f15">1. Skontrolovať rozsah resetu</button>
<pre id="wipeInfo">Reset sa nespustil.</pre>
<button id="wipeExecute" disabled style="background:#ff7183;color:#3a101a">2. Natrvalo vymazať všetkých hráčov</button>
</section><label>🎨 Špeciálne nátery a 🥇 prvé lety (riadok: <i>OM-ABC = Retro náter</i> alebo <i>2026-12-15 WZZ1234 = Prvý let do Dubaja</i>)<textarea id="spx" rows="5" style="width:100%;box-sizing:border-box;border-radius:12px;padding:10px;font:14px monospace"></textarea></label><button id="spb">💾 Uložiť nátery a prvé lety</button><button id="bmk">📌 Záložka obnovy databázy (pred veľkou zmenou)</button><button id="q">🚩 Skryté mená na kontrolu</button><div id="qb"></div><input id="nk" placeholder="Prezývka hráča (overenie kartičiek)"><button id="ov">🔎 Prečo nie sú kartičky overené</button><pre id="o" role="status"></pre></details></main>
<script>const $=i=>document.getElementById(i),o=$("o"),H=()=>({"Content-Type":"application/json","x-admin-key":$("k").value});
let REP=null,RANGE=30,statsSeq=0;const NL=String.fromCharCode(10);
const el=(t,a,...k)=>{const e=document.createElement(t);if(a)for(const x in a){if(x==="text")e.textContent=a[x];else if(x==="cls")e.className=a[x];else e.setAttribute(x,a[x])}for(const c of k)e.append(c);return e};
const nf=v=>v==null||v===""?"–":typeof v==="number"?v.toLocaleString("sk-SK"):String(v);
const pc=v=>v==null?"–":String(v).replace(".",",")+" %";
const L={active:"Aktívni hráči",newPlayers:"Noví hráči",returning:"Vracajúci sa",waves:"Ligové mávnutia",wavers:"Mávajúci hráči",d1Cohort:"Včera noví",d1Back:"Z nich dnes späť",waveChecks:"Overovania mávnutí",waveVerified:"Overené mávnutia",newPlanes:"Nové lietadlá v zbierkach",newCards:"Nové kartičky",collectors:"Zberatelia dňa",pushNew:"Nové odbery upozornení",moment:"Spoločný moment",mails:"Pohľadnice",golden:"Zlaté lietadlá",duels:"Súboje",errors:"Chyby appky"};
const SPD={"1":"do 1 s","2":"1 – 2 s","4":"2 – 4 s","8":"4 – 8 s","9":"viac ako 8 s"};
const U={active:"Otvorili appku",ask_seen:"Videli prosbu o zdieľanie",ask_share:"Zdieľali obrázok zbierky",recap_seen:"Videli ranný súhrn",recap_wave:"Mávali v deň, keď videli súhrn",recap_share:"Zdieľali výsledok",recap_off:"Vypli ranný súhrn",recap_push:"Zapli ranné výsledky do mobilu",week_seen:"Videli vyhlásenie týždňa",rival_ok:"Prijali súpera týždňa",rank_day:"Pozreli dnešné poradie",rank_types:"Pozreli Najviac typov",rank_fame:"Pozreli víťazov",v_now:"Otvorenie Oblohy",v_journal:"Otvorenie Denníka",v_col:"Otvorenie Hangára",league:"Zobrazená Liga",national_atlas:"Zobrazený Atlas Slovenska",competition_seen:"Viditeľné skratky Liga a Atlas",league_open:"Ťuknutie na skratku Liga",year_open:"Otvorený Ročník",league_loaded:"Načítaná Liga zo skratky",atlas_open:"Ťuknutie na skratku Atlas",atlas_loaded:"Načítaný Atlas zo skratky",radar_ready:"Načítaný živý radar",radar_eligible:"Na radare vhodné lietadlo s GPS",ar:"Pokus o otvorenie kamery (AR)",sound:"Spustenie Počúvaj oblohu",record:"Pokus o nahrávanie hudby",wave:"Pokus o mávnutie",share:"Otvorenie zdieľania obrázka",card:"Detail kartičky",track:"Sledovanie letu",gift:"Darček",wrapped:"Týždenný súhrn",pass:"Pas / album",entry:"Záznam v denníku",tripshare:"Pokus o zdieľanie výpravy",journal_first_empty:"Denník: prvé otvorenie bez záznamov",journal_first_filled:"Denník: prvé otvorenie so záznamami",journal_history_seen:"Denník: zobrazená história",journal_list_entry:"Denník: otvorený záznam zo zoznamu",journal_pass_seen:"Denník: viditeľná skratka pasu",journal_pass_open:"Denník: pas otvorený zo skratky",journal_preview_ready:"Denník: vytvorený náhľad výpravy",journal_map_failed:"Denník: mapu sa nepodarilo načítať",ios:"iPhone / iPad",android:"Android",other:"Iné zariadenie",pwa:"Z plochy (appka)",web:"V prehliadači"};
const J={firstEmpty:"Prvé otvorenie bez záznamov / všetky klasifikované",entryFromList:"Otvorený záznam zo zoznamu / zobrazená história",passFromShortcut:"Pas otvorený zo skratky / zobrazená skratka",previewReady:"Vytvorený náhľad výpravy",mapFailed:"Mapu sa nepodarilo načítať"};
const R={first_location:"Prvý stav: bez použiteľnej polohy",first_gps:"Prvý stav: čaká na GPS",first_city:"Prvý stav: režim mesta",first_ready:"Prvý stav: vhodný let",first_quiet:"Prvý stav: bez vhodného letu",first_stale:"Prvý stav: posledné známe dáta",first_unavailable:"Prvý stav: radar nedostupný alebo offline",attempt_after_opportunity:"Pokus po zobrazení vhodného letu / dni s príležitosťou",opportunity:"Deň s príležitosťou zamávať",attempt:"Pokus o mávnutie",result_verified:"Overené / dni s pokusom",result_pending:"Čaká na overenie / dni s pokusom",result_low:"Príliš nízko / dni s pokusom",result_gps:"Poloha nebola k dispozícii / dni s pokusom",result_stale:"Neaktuálne dáta / dni s pokusom",result_other:"Iný výsledok / dni s pokusom"};
const usageLabel=k=>U[k]||R[k.replace(/^radar_/,"")]||HU[k.replace(/^hangar_/,"")]||CU[k.replace(/^collector_/,"")]||k;
const HG={firstEmpty:"Prvý videný stav bez vlastnej kartičky / všetky klasifikované",albumDetail:"Detail z albumu / videná vlastná kartička v albume",featureDetail:"Detail z úvodu Hangára / videná vystavená kartička",vaultOpening:"Klenotnica otvorená z hlavnej skratky / videná skratka",vaultDetail:"Detail z Klenotnice / videný klenot v mriežke",premiumReveal:"Zobrazená kartička / videná ponuka odhaliť klenot po mávnutí",pinSaved:"Uložené ručné pripnutie / videná dostupná možnosť pripnúť"};
const HU={first_empty:"Videný prvý stav bez vlastnej kartičky",first_owned:"Videný prvý stav s vlastnou kartičkou",album_seen:"Videná vlastná kartička v albume",album_detail:"Otvorený detail z albumu",feature_seen:"Videná vystavená kartička",feature_detail:"Otvorený detail z úvodu Hangára",vault_entry_seen:"Videná hlavná skratka Klenotnice",vault_open:"Otvorená Klenotnica z hlavnej skratky",vault_cards_seen:"Videný klenot v mriežke",vault_detail:"Otvorený detail z Klenotnice",reveal_offer:"Videná ponuka odhaliť nový klenot",reveal_art:"Skutočne zobrazená kartička po odhalení",pin_seen:"Videná možnosť ručne pripnúť",pin_saved:"Uložené ručné pripnutie"};
const CG={sameDayReveal:"Odhalenie v deň získania / získané odmeny",delayedReveal:"Neskoršie odhalenie (bez podielu)",huntChosen:"Vybraný osobný lov / videná možnosť výberu",formCompleted:"Dokončená forma / videná príležitosť"};
const CU={obtained:"Získaná odmena",revealed:"Odhalené v deň získania",delayed_open:"Odhalené v neskorší deň",hunt_seen:"Videná možnosť osobného lovu",hunt_chosen:"Vybraný osobný lov",form_seen:"Videná príležitosť na formu",form_completed:"Dokončená forma po videnej príležitosti"};
const F={open:"Otvorenie",onboard:"Prešiel úvodom",gps_ok:"Povolil polohu",gps_deny:"Zamietol polohu",manual:"Ručná poloha",wave1:"Prvé mávnutie",catch1:"Prvé lietadlo",catch5:"5 lietadiel",day2:"Návrat 2. deň",day7:"Návrat po týždni",install:"Pridal na plochu",push_ok:"Zapol upozornenia",share:"Zdieľal",ref_join:"Prišiel cez pozvánku",verified:"Overené mávnutie",demo:"Skúsil cvičné mávnutie",tt_open:"TikTok SK: noví",tt_wave:"TikTok SK: prvé mávnutie",ttcz_open:"TikTok CZ: noví",ttcz_wave:"TikTok CZ: prvé mávnutie",z_open:"Od hráčov: noví",z_wave:"Od hráčov: prvé mávnutie"};
const KP=[["users","Hráči celkom","všetky herné účty"],["dau","Aktívni dnes","otvorili appku dnes"],["wau","Aktívni za 7 dní",""],["mau","Aktívni za 30 dní",""],["stickiness","Lepivosť","dnes / 30 dní (DAU/MAU)","%"],["newToday","Noví dnes",""],["new7","Noví za 7 dní",""],["new30","Noví za 30 dní",""],["wavesToday","Ligové mávnutia dnes",""],["waves7","Ligové mávnutia za 7 dní",""],["wavesAll","Ligové mávnutia celkom",""],["wavers7","Mávajúci za 7 dní","aspoň 1 mávnutie"],["wavesPerWaver7","Mávnutí na hráča","za 7 dní, len mávajúci"],["activeToWaver7","Aktívni, čo mávli","za 7 dní","%"],["verified7","Overené mávnutia","za 7 dní","%"],["collectors","Zberatelia","majú lietadlo v zbierke"],["cardOwners","Majú kartičku",""],["pushSubs","Odbery upozornení",""],["pushMoment","Odber Spoločného momentu",""],["emailAccounts","Účty so zálohou e-mailom",""],["nicknames","Hráči s prezývkou",""],["teams","Tímy",""],["teamMembers","Členovia tímov",""],["friendPairs","Dvojice kamarátov",""],["tracks","Sledované lety",""],["referrals","Prišli cez pozvánku",""],["giftsMade","Darčeky vytvorené",""],["giftsUsed","Darčeky prijaté",""],["streak7plus","Séria 7+ dní","aktívne série"]];
const table=(cols,rows)=>{const t=el("table");const h=el("tr");cols.forEach(c=>h.append(el("th",{scope:"col",text:c[1]})));t.append(el("thead",null,h));const b=el("tbody");rows.forEach(r=>{const tr=el("tr");cols.forEach(c=>tr.append(el("td",{text:c[2]?c[2](r[c[0]],r):nf(r[c[0]])})));b.append(tr)});t.append(b);return el("div",{cls:"tbl",tabindex:"0",role:"region","aria-label":cols.map(c=>c[1]).join(", ")},t)};
const hbars=(title,rows,lab,val,fmt)=>{const box=el("div",{cls:"chart"},el("h3",{text:title}));const mx=Math.max(1,...rows.map(r=>+r[val]||0));if(!rows.length)box.append(el("p",{cls:"note",text:"Zatiaľ bez údajov."}));rows.forEach(r=>{const i=el("i");i.style.width=Math.max(0,Math.round((+r[val]||0)/mx*100))+"%";box.append(el("div",{cls:"hbar"},el("div",{text:lab(r)}),el("div",null,i),el("span",{text:fmt?fmt(r):nf(r[val])})))});return box};
const NS="http://www.w3.org/2000/svg",sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const x in a)e.setAttribute(x,a[x]);return e};
const colChart=(title,rows,key,col,lab)=>{const box=el("div",{cls:"chart"},el("h3",{text:title}));const w=640,h=150,n=Math.max(1,rows.length),mx=Math.max(1,...rows.map(r=>+r[key]||0)),bw=w/n;const s=sv("svg",{viewBox:"0 0 "+w+" "+(h+22),role:"img","aria-label":title});
 rows.forEach((r,i)=>{const v=+r[key]||0,bh=Math.round(v/mx*(h-16));const rc=sv("rect",{x:i*bw+1,y:h-bh,width:Math.max(1,bw-2),height:bh,rx:2,fill:col});const tt=sv("title",{});tt.textContent=lab(r)+": "+nf(r[key]);rc.append(tt);if(r[key]!=null)s.append(rc);
  const step=Math.ceil(n/12);if(i%step===0){const tx=sv("text",{x:i*bw+bw/2,y:h+15,"font-size":10,fill:"#aeb8d6","text-anchor":"middle"});tx.textContent=lab(r);s.append(tx)}});
 const top=sv("text",{x:4,y:11,"font-size":10,fill:"#aeb8d6"});top.textContent="max "+nf(mx);s.append(top);box.append(s);return box};
const dlab=r=>r.day.slice(8)+"."+r.day.slice(5,7)+".";
function insights(j){const k=j.kpi,o=[];const d=j.days;
 const avg=(key,a,b)=>{const v=d.slice(a,b).map(r=>r[key]).filter(x=>x!=null);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null};
 const a7=avg("active",1,8),p7=avg("active",8,15);
 if(d.length>=15&&a7!=null&&p7)o.push(["","Denný priemer aktivity za posledných 7 uzavretých dní: "+nf(Math.round(a7))+" ("+(a7>=p7?"+":"")+Math.round((a7/p7-1)*100)+" % oproti predchádzajúcim 7 dňom)."]);
 if(k.verified7!=null){
  const first=j.reasonGroups.find(r=>r.why!=="overené");
  o.push(["","Výsledok overení za 7 dní: "+pc(k.verified7)+(first?". Najčastejší dôvod neúspechu: "+first.why+" ("+nf(first.n)+" pokusov).":".")]);
 }
 const er=d.slice(0,7).reduce((s,r)=>s+(r.errors||0),0);if(er)o.push([er>50?"warn":"",'Chyby appky za 7 dní: '+er+'.']);
 if(j.radar&&j.radar.ageSec!=null)o.push([j.radar.ageSec>45?"warn":"",'Radar: snímka pred '+j.radar.ageSec+' s, obnova každých '+j.radar.intervalSec+' s ('+(j.radar.provider||"?")+').']);
 return o}
const ST={ok:"✅",warn:"⚠️",bad:"❌"};
const picVal=r=>r.value==null?"–":r.unit==="%"?pc(r.value):nf(r.value);
const picTrend=r=>r.prev==null?"":(r.value>r.prev?"▲ ":r.value<r.prev?"▼ ":"= ")+"predtým "+nf(r.prev);
function pictureView(j){const rows=j.picture||[],out=[];
 [...new Set(rows.map(r=>r.area))].forEach(a=>{out.push(el("h3",{text:a}));rows.filter(r=>r.area===a).forEach(r=>{const t=picTrend(r);
  out.push(el("div",{cls:"pic "+(r.status||"info")},el("span",{cls:"pi",text:ST[r.status]||"ℹ️"}),el("div",null,el("b",{text:r.label}),el("small",{text:r.note})),el("div",{cls:"pv"},el("strong",{text:picVal(r)}),t?el("small",{text:t}):"")))})});
 const n=k=>rows.filter(r=>r.status===k).length;
 $("picSum").textContent="❌ Problémy: "+n("bad")+" · ⚠️ Pozor: "+n("warn")+" · ✅ V poriadku: "+n("ok");
 return out}
function render(j){REP=j;$("picture").replaceChildren(...pictureView(j));
 $("gen").textContent="Stav k "+new Date(j.generated).toLocaleString("sk-SK",{timeZone:"Europe/Bratislava"})+" · denný prehľad "+j.range+" dní · ostatné obdobia sú uvedené pri metrikách.";
 const m=j.metrics;
 const tile=(title,value,detail)=>el("article",{cls:"metric"},el("span",{text:title}),el("b",{text:value}),el("small",{text:detail}));
 const ratio=(r,caption)=>r.eligible?nf(r.completed)+" z "+nf(r.eligible)+" · "+caption:"Zatiaľ bez úplne pozorovaných hráčov.";
 $("heroMetrics").replaceChildren(
  tile("Prvé overené mávnutie",pc(m.activation24.percent),ratio(m.activation24,"do 24 h od registrácie; noví pred 1–7 dňami")),
  tile("Návrat nasledujúci deň",pc(m.returnNextDay.percent),ratio(m.returnNextDay,"7 uzavretých dní návratu")),
  tile("Aktívni hráči",nf(j.kpi.wau),"Unikátni hráči za 7 kalendárnych dní vrátane dneška"),
  tile("Aktívni, ktorí mávli",pc(j.kpi.activeToWaver7),nf(j.kpi.activeWavers7)+" z "+nf(j.kpi.wau)+" aktívnych · 7 dní"));
 const ins=$("insights");ins.replaceChildren(...insights(j).map(([c,t])=>el("li",{cls:c,text:(c?"⚠️ ":"• ")+t})));
 $("kpis").replaceChildren(...KP.map(([key,l,hint,unit])=>el("div",{cls:"kpi"},el("span",{text:l}),el("b",{text:unit?pc(j.kpi[key]):nf(j.kpi[key])}),hint?el("small",{text:hint}):"")));
 const d=j.days.slice().reverse();
 $("sumCharts").replaceChildren(colChart("👤 Aktívni hráči za deň",d,"active","#6dffc7",dlab),colChart("🆕 Noví hráči za deň",d,"newPlayers","#8fb8ff",dlab),colChart("👋 Ligové mávnutia za deň",d,"waves","#ffcf4f",dlab));
 const cv=k=>(value,row)=>row[k+"Eligible"]?pc(value)+" · "+nf(row[k+"Returned"])+"/"+nf(row[k+"Eligible"]):"–";
 $("cohorts").replaceChildren(table([["week","Obdobie registrácie"],["size","Registrácie"],["d1","D1",cv("d1")],["d2_7","D2–7",cv("d2_7")],["d8_14","D8–14",cv("d8_14")],["d15_30","D15–30",cv("d15_30")]],j.cohorts),
  colChart("↩️ Návrat na druhý deň (%)",d.filter(r=>r.d1Cohort&&r.d1Back!=null).map(r=>({...r,p:r.d1Back==null?0:Math.round(r.d1Back/r.d1Cohort*100)})),"p","#c7a8ff",dlab));
 const sg=j.segments;$("segments").replaceChildren(hbars("Aktívne dni za 30 dní (koľko hráčov)",sg.activeDays30,r=>r.label,"players"),hbars("Mávnutia na hráča za 7 dní",sg.waves7,r=>r.label,"players"),hbars("Veľkosť zbierky lietadiel",sg.planesAll,r=>r.label,"players"),hbars("Počet kartičiek",sg.cardsAll,r=>r.label,"players"));
 $("behav").replaceChildren(colChart("🕐 Všetky evidované mávnutia podľa hodiny (7 dní)",j.hours,"waves","#ffcf4f",r=>r.hour+"h"),hbars("📅 Všetky evidované mávnutia podľa dňa v týždni (7 dní)",j.weekdays,r=>r.day,"waves"),
  hbars("🗺️ Kraje (7 dní): mávnutia · hráči",j.regions,r=>r.k||"?","waves",r=>nf(r.waves)+" · "+nf(r.players)),hbars("🏘️ Mestá a obce (7 dní)",j.towns,r=>r.town||"?","waves"));
 $("content").replaceChildren(el("h3",{text:"✈️ Lietadlá bez kartičky (30 dní): typ, ktorý databáza nepozná, alebo typ mimo Atlasu"}),(j.mystery||[]).length?table([["type","Typ"],["kind","Prečo"],["waves","Mávnutia"],["planes","Lietadiel"],["example","Príklad letu"]],j.mystery):el("p",{cls:"note",text:"Všetky zamávané lietadlá majú kartičku."}),
  hbars("🃏 Najčastejšie nové kartičky (30 dní, hráčov)",j.types,r=>r.type,"players"),
  hbars("✈️ Najviac zamávané lietadlá (7 dní)",j.planes,r=>[r.call,r.type,r.dest].filter(Boolean).join(" · ")||r.hex,"waves"),
  hbars("✅ Výsledok overenia mávnutí (7 dní)",j.reasonGroups,r=>r.why,"n"),hbars("😊 Reakcie (7 dní)",j.emoji,r=>r.emoji,"n"));
 $("feat").replaceChildren(hbars("Jednorazové udalosti zariadení (7 dní)",j.funnel.filter(r=>r.n>0),r=>F[r.step]||r.step,"n"),
  hbars("Používanie funkcií (súčet denných počtov za 7 dní)",j.usage,r=>usageLabel(r.key),"n"),hbars("Zariadenia a spôsob spustenia",j.platforms,r=>U[r.key]||r.key,"n"),hbars("Jazyk appky",j.langs||[],r=>r.key==="cs"?"Čeština":"Slovenčina","n"),hbars("Spustenie appky (7 dní)",j.speed||[],r=>SPD[r.key]||r.key,"n"),hbars("Prvý radar od otvorenia (7 dní)",j.radarSpeed||[],r=>SPD[r.key]||r.key,"n"),hbars("Verzie appky",j.versions,r=>"v"+r.key,"n"));
 const jm=j.journal||[];
 $("journalMetrics").replaceChildren(jm.some(r=>r.completed||r.eligible)
  ?table([["metric","Ukazovateľ",v=>J[v]||v],["completed","Počet"],["eligible","Základ"],["percent","Podiel",pc]],jm)
  :el("p",{cls:"note",text:"Zatiaľ bez nameraných udalostí Denníka v179."}));
 const ru=j.radarUsage||[];
 $("radarUsage").replaceChildren(ru.some(r=>r.completed||r.eligible)
  ?table([["metric","Ukazovateľ",v=>R[v]||v],["completed","Počet"],["eligible","Základ"],["percent","Podiel",pc]],ru)
  :el("p",{cls:"note",text:"Zatiaľ bez nameraných udalostí Oblohy v180."}));
 const hu=j.hangarUsage||[];
 const hw=j.hangarWindow;
 $("hangarWindow").textContent=hw?"Obdobie "+hw.start+" až "+hw.end+" · dnešok nie je uzavretý. "+(hw.firstObserved?"Prvé zaznamenané meranie v tomto období: "+hw.firstObserved+".":"V tomto období zatiaľ nie sú merania Hangára."):"";
 $("hangarUsage").replaceChildren(hu.some(r=>r.completed||r.eligible)
  ?table([["metric","Ukazovateľ",v=>HG[v]||v],["completed","Počet"],["eligible","Základ"],["percent","Podiel",pc]],hu)
  :el("p",{cls:"note",text:"Zatiaľ bez nameraných udalostí Hangára."}));
 const cu=j.collectorUsage||[],cw=j.collectorWindow;
 $("collectorWindow").textContent=cw?"Obdobie "+cw.start+" až "+cw.end+". "+(cw.firstObserved?"Prvé zaznamenané meranie v tomto období: "+cw.firstObserved+".":"V tomto období zatiaľ nie sú zberateľské merania."):"";
 $("collectorUsage").replaceChildren(cu.some(r=>r.completed||r.eligible)
  ?table([["metric","Ukazovateľ",v=>CG[v]||v],["completed","Počet"],["eligible","Základ"],["percent","Podiel",pc]],cu)
  :el("p",{cls:"note",text:"Zatiaľ bez nameraných zberateľských ciest."}));
 const rd=j.radar||{};
 $("tech").replaceChildren(el("div",{cls:"kpis"},el("div",{cls:"kpi"},el("span",{text:"Vek snímky radaru"}),el("b",{text:rd.ageSec==null?"–":rd.ageSec+" s"}),el("small",{text:"zdroj "+(rd.provider||"–")+", obnova "+(rd.intervalSec||"–")+" s"})),el("div",{cls:"kpi"},el("span",{text:"Veľkosť databázy"}),el("b",{text:j.dbBytes?(j.dbBytes/1048576).toFixed(1).replace(".",",")+" MB":"–"}))),
  table([["name","Zdroj ADS-B"],["today","Dotazy dnes"],["limit","Denný limit"],["status","Posledný stav"]],rd.sources||[]),
  hbars("⚙️ Prevádzkové počítadlá (14 dní)",j.sig,r=>r.k,"n"),hbars("🐞 Chyby appky (14 dní)",j.errors,r=>r.msg,"n"));
 const cols=["day",...Object.keys(L)];$("daysTbl").replaceChildren(table(cols.map(c=>[c,c==="day"?"Deň":L[c]]),j.days));
 $("statsRaw").textContent=JSON.stringify(j,null,1);
 $("missionGoal").value=j.missionGoal??0;$("csv").disabled=$("csvShare").disabled=false;$("stats").hidden=false}
// CSV: oddeľovač ; a BOM, aby sa správne otvoril v Exceli/Numbers so slovenským nastavením
const cell=v=>{if(v==null)return "";let s=typeof v==="number"?String(v).replace(".",","):String(v);if(/^[=+@-]/.test(s)&&typeof v!=="number")s="'"+s;return /[;"]/.test(s)||s.indexOf(NL)>=0?'"'+s.split('"').join('""')+'"':s};
const sect=(name,rows,cols)=>{if(!rows||!rows.length)return ["# "+name,"(bez údajov)",""];cols=cols||[...new Set(rows.flatMap(r=>Object.keys(r)))];return ["# "+name,cols.map(cell).join(";"),...rows.map(r=>cols.map(c=>cell(r[c])).join(";")),""]};
function csvText(j){const k=j.kpi;return "﻿"+[
 "# Čo to letí? – štatistiky;"+cell(j.generated)+";obdobie "+j.range+" dní","waves v sekcii Po dňoch znamená ligové mávnutia","",
 ...sect("Obraz hry (7 dní, porovnanie s predchádzajúcimi 7 dňami)",(j.picture||[]).map(r=>({oblast:r.area,otazka:r.label,hodnota:r.value,jednotka:r.unit,predtym:r.prev,stav:({ok:"v poriadku",warn:"pozor",bad:"problém"})[r.status]||"info",vysvetlenie:r.note})),["oblast","otazka","hodnota","jednotka","predtym","stav","vysvetlenie"]),
 ...sect("Lietadlá bez kartičky (30 dní)",j.mystery||[],["type","kind","waves","planes","example"]),
 ...sect("Prehľad (KPI)",Object.keys(k).map(x=>({ukazovatel:x,nazov:(KP.find(p=>p[0]===x)||[0,x])[1],hodnota:k[x]}))),
 ...sect("Aktivácia a návrat",Object.entries(j.metrics).map(([metric,r])=>({metric,...r}))),
 ...sect("Kohorty (% návratu a menovatele)",j.cohorts),
 ...sect("Aktívne dni za 30 dní",j.segments.activeDays30),...sect("Mávnutia na hráča za 7 dní",j.segments.waves7),...sect("Zbierka lietadiel",j.segments.planesAll),...sect("Kartičky",j.segments.cardsAll),
 ...sect("Hodiny: všetky evidované mávnutia (7 dní)",j.hours),...sect("Dni v týždni: všetky evidované mávnutia (7 dní)",j.weekdays),...sect("Kraje (7 dní)",j.regions),...sect("Mestá (7 dní)",j.towns),
 ...sect("Kartičky (30 dní)",j.types),...sect("Lietadlá (7 dní)",j.planes),...sect("Overenie mávnutí (7 dní)",j.reasons),...sect("Skupiny dôvodov overenia (7 dní)",j.reasonGroups),...sect("Reakcie (7 dní)",j.emoji),
 ...sect("Samostatné udalosti (7 dní)",j.funnel),...sect("Funkcie (dni zariadení, 7 dní)",j.usage.map(r=>({...r,label:usageLabel(r.key)}))),...sect("Zariadenia (7 dní)",j.platforms),...sect("Jazyk (7 dní)",j.langs||[]),...sect("Verzie (7 dní)",j.versions),
 ...sect("Denník (dni zariadení, 7 dní)",(j.journal||[]).map(r=>({...r,label:J[r.metric]||r.metric})),["metric","label","completed","eligible","percent"]),
 ...sect("Obloha (dni zariadení, 7 dní)",(j.radarUsage||[]).map(r=>({...r,label:R[r.metric]||r.metric})),["metric","label","completed","eligible","percent"]),
 ...sect("Obdobie merania Hangára",j.hangarWindow?[j.hangarWindow]:[],["start","end","days","firstObserved"]),
 ...sect("Hangár (dni zariadení, zvolené obdobie)",(j.hangarUsage||[]).map(r=>({...r,label:HG[r.metric]||r.metric})),["metric","label","completed","eligible","percent"]),
 ...sect("Obdobie zberateľských ciest",j.collectorWindow?[j.collectorWindow]:[],["start","end","days","firstObserved"]),
 ...sect("Zberateľské cesty (dni zariadení, zvolené obdobie)",(j.collectorUsage||[]).map(r=>({...r,label:CG[r.metric]||r.metric})),["metric","label","completed","eligible","percent"]),
 ...sect("Prevádzka (14 dní)",j.sig),...sect("Chyby (14 dní)",j.errors),...sect("Radar",(j.radar&&j.radar.sources)||[]),
 ...sect("Po dňoch (podrobne)",j.days,["day",...Object.keys(L),...[...new Set(j.days.flatMap(r=>Object.keys(r)))].filter(x=>x!=="day"&&!L[x]&&x.indexOf("ev_v_")!==0).sort()])
].join(NL)}
const csvFile=()=>new File([csvText(REP)],"cotoleti-statistiky-"+REP.today+"-"+REP.range+"d.csv",{type:"text/csv"});
$("csv").onclick=()=>{if(!REP)return;const f=csvFile(),a=el("a",{href:URL.createObjectURL(f),download:f.name});document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};
$("csvShare").onclick=async()=>{if(!REP)return;const f=csvFile();try{if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],title:f.name});else $("csv").click()}catch(e){}};
document.querySelectorAll("#range button").forEach(b=>b.onclick=()=>{RANGE=+b.dataset.r;document.querySelectorAll("#range button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));if(REP)$("s").click()});
const TIER={l:"⭐ legendárna",e:"✨ epická",r:"💎 vzácna"};
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?"práve teraz":m<60?"pred "+m+" min":m<1440?"pred "+Math.round(m/60)+" h":"pred "+Math.round(m/1440)+" d"};
const hm=t=>new Date(t).toLocaleTimeString("sk-SK",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Bratislava"});
let LIVE_T=null;
function renderLive(j){
 const n=j.now,d=j.today,k=(l,v,h)=>el("div",{cls:"kpi"},el("span",{text:l}),el("b",{text:nf(v)}),h?el("small",{text:h}):"");
 $("liveAt").textContent="aktualizované "+hm(j.generated);
 $("liveNow").replaceChildren(k("Práve hrá",n.n5,"radar za 5 min"),k("Za 15 min",n.n15,""),k("Za hodinu",n.n60,""));
 const ver=d.checks?Math.round((d.verified||0)/d.checks*100)+" % overených":"";
 $("liveKpis").replaceChildren(k("Dnes aktívni",d.active,"z "+nf(j.users)+" hráčov"),k("Dnes noví",d.newPlayers,j.lastNew?"posledný "+ago(j.lastNew):""),k("Ligové mávnutia dnes",d.waves,(d.wavers||0)+" mávajúcich spolu"),
  k("Overenia dnes",d.checks,ver),k("Nové kartičky dnes",d.newCards,""),k("Radar",j.radar.ageSec==null?"–":j.radar.ageSec+" s",(j.radar.planes==null?"":nf(j.radar.planes)+" lietadiel · ")+(j.radar.provider||"")),
  k("Nové upozornenia dnes",d.pushNew,""),k("Chyby dnes",d.errors||0,""));
 $("liveChart").replaceChildren(colChart("👋 Všetky evidované mávnutia za posledné 3 hodiny (po 10 min)",j.buckets,"waves","#ffcf4f",r=>hm(r.t)));
 const f=$("liveFeed");
 if(!j.feed.length)f.replaceChildren(el("li",null,el("span",{text:""}),el("b",{text:"Dnes zatiaľ nikto nemával."}),el("em",{text:""})));
 else f.replaceChildren(...j.feed.map(r=>el("li",{cls:(r.ok?"ok":"")+(TIER[r.tier]?" rare":"")},el("span",{text:hm(r.t)}),
  el("div",null,el("b",{text:(r.ok?"✅ ":"❌ ")+(r.type||"neznámy typ")+(TIER[r.tier]?" · "+TIER[r.tier]:"")}),r.ok?"":el("div",null,el("em",{text:r.why}))),el("em",{text:r.k||""}))));
 $("live").hidden=false}
async function loadLive(){
 const key=$("k").value,seq=statsSeq;
 if(!REP||!key||document.hidden)return;
 try{const r=await fetch("/api/live",{method:"POST",headers:H(),body:JSON.stringify({key})});
 if(seq!==statsSeq||key!==$("k").value||!REP)return;
 if(!r.ok){if(r.status===401||r.status===429){clearInterval(LIVE_T);LIVE_T=null;$("live").hidden=true}return}
 const j=await r.json();if(seq===statsSeq&&key===$("k").value&&REP)renderLive(j)
 }catch(e){}}
function startLive(){loadLive();if(!LIVE_T)LIVE_T=setInterval(loadLive,20000)}
document.querySelector('a[href="#t-admin"]').onclick=()=>$("t-admin").open=true;
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&LIVE_T)loadLive()});
$("s").onclick=async()=>{
 const status=$("statsStatus"),seq=++statsSeq;
 status.textContent="Načítavam…";
 try{
 const key=$("k").value;
 if(!key){status.textContent="Zadaj hodnotu ADMIN_KEY, nie názov premennej.";return}
 const r=await fetch("/api/stats",{method:"POST",headers:H(),body:JSON.stringify({key,range:RANGE})});
 const j=await r.json();
 if(seq!==statsSeq)return;
 if(r.status===401){REP=null;$("stats").hidden=true;$("live").hidden=true;$("csv").disabled=$("csvShare").disabled=true;clearInterval(LIVE_T);LIVE_T=null;status.textContent=j.configured===false?"⚠️ Produkčný server nevidí ADMIN_KEY. Skontroluj, či je Secret aktívny v nasadení Workeru (nie iba uložený v Settings).":j.keyReceived===false?"⚠️ Server nedostal zadaný kľúč. Skontroluj pripojenie a aktuálne nasadenie.":"⚠️ Server ADMIN_KEY vidí, ale zadaná hodnota sa nezhoduje. Zadaj hodnotu Secret presne tak, ako bola uložená, bez ďalších medzier.";return}
 if(!r.ok){status.textContent="Server odpovedal chybou "+r.status+": "+(j.error||"neznáma");return}
 render(j);status.textContent="";startLive();
 }catch(e){status.textContent="Spojenie so serverom zlyhalo. Skús obnoviť stránku."}};
$("f").onclick=async()=>{o.textContent="…";const r=await fetch("/api/admin",{method:"POST",headers:H(),body:JSON.stringify({flags:{santaPush:$("sp").value==="1",sunWave:$("sw").value==="1",edPush:$("ep").value==="1",social:$("so").value,hideMil:$("hm").value==="1"}})});o.textContent=JSON.stringify(await r.json(),null,1)};
const A=async x=>{const r=await fetch("/api/admin",{method:"POST",headers:H(),body:JSON.stringify({...x,key:$("k").value})});return r.json()};
$("missionSave").onclick=async()=>{
  const input=$("missionGoal"), status=$("missionStatus");
  if(!input.value||!input.checkValidity()){status.textContent="Zadaj celý počet mávnutí od 0 do 1 000 000.";return}
  try{
    const j=await A({missionGoal:input.valueAsNumber});
    if(!j.ok)status.textContent="Cieľ sa nepodarilo uložiť. Skontroluj kľúč.";
    else if(!j.missionGoal)status.textContent="Misia je pozastavená.";
    else if(j.currentGoal===j.missionGoal)status.textContent="Cieľ na tento týždeň: "+j.currentGoal+" mávnutí.";
    else status.textContent="Tento týždeň: "+j.currentGoal+" mávnutí. Od pondelka: "+j.missionGoal+" mávnutí.";
  }catch(e){status.textContent="Spojenie so serverom zlyhalo."}
};
const Q=async x=>{const j=await A(x||{});const qb=$("qb");qb.innerHTML="";(j.naKontrolu||[]).forEach(z=>{const d=document.createElement("div");d.style.cssText="background:#ffffff14;border-radius:12px;padding:10px;margin:6px 0";d.textContent=z.name+" · "+z.why+" ";const ok=document.createElement("button");ok.textContent="✅ Ponechať zákaz";ok.onclick=()=>Q({confirm:z.name});const no=document.createElement("button");no.textContent="↩️ Meno je v poriadku";no.style.background="#ffcf4f";no.onclick=()=>Q({unban:z.name});d.append(ok,no);qb.append(d)});for(const z of j.podnety||[]){const d=document.createElement("div");d.style.padding="10px";d.textContent=z.name+" · nahlásenia: "+z.count+" ";const no=document.createElement("button");no.textContent="Uzavrieť podnet";no.onclick=()=>Q({dismissReport:z.name});const hide=document.createElement("button");hide.textContent="Skryť meno";hide.onclick=()=>Q({hideReport:z.name});d.append(hide,no);qb.append(d)}if(!qb.hasChildNodes())qb.textContent="Nič na kontrolu 👍"};
$("q").onclick=()=>Q();
$("bmk").onclick=async()=>{o.textContent="…";const j=await A({bookmark:true});o.textContent="Záložky obnovy (najnovšia hore):\\n"+(j.zalozky||[]).map(z=>new Date(z.t).toLocaleString("sk-SK")+"  "+z.bm).join("\\n")};
$("spb").onclick=async()=>{o.textContent="…";const j=await A({specials:$("spx").value});const s=j.specials||{lv:{},fi:[]};o.textContent="Uložené: "+Object.keys(s.lv).length+" náterov, "+s.fi.length+" prvých letov"};
const staffDo=async mode=>{
 const out=$("staffStatus"),target=$("staffTarget").value.trim();
 if(!target){out.textContent="Zadaj e-mail účtu alebo verejné ID.";return}
 $("staffSet").disabled=$("staffClear").disabled=true;out.textContent="Ukladám…";
 try{const j=await A({staff:mode,target});
  out.textContent=j.ok?(j.adm?"Hotovo. Titul má "+j.nick+".":"Titul bol odobratý: "+j.nick+"."):({target:"Zadaj presný e-mail alebo verejné ID.",notfound:"Účet sa nenašiel. E-mail musí byť pripojený v hre.",ambiguous:"Výsledok nie je jednoznačný.",nonick:"Účet nemá prezývku. Nastav si ju najprv v hre.",kid:"Detský účet nemôže mať titul.",auth:"Skontroluj správcovský kľúč.",rate:"Príliš veľa pokusov. Chvíľu počkaj.",locked:"Prístup je dočasne zablokovaný."}[j.error]||"Nepodarilo sa.");
  if(j.ok)$("staffTarget").value="";
 }catch(e){out.textContent="Spojenie so serverom zlyhalo."}
 $("staffSet").disabled=$("staffClear").disabled=false;
};
$("staffForm").onsubmit=e=>{e.preventDefault();staffDo("set")};$("staffClear").onclick=()=>staffDo("clear");
let eraseTicket=null,eraseBusy=false,eraseSeq=0;
const eraseError=k=>({target:"Zadaj presné verejné ID hráča alebo pripojený e-mail.",notfound:"Účet sa nenašiel.",ambiguous:"Výsledok nie je jednoznačný. Použi pripojený e-mail.",confirm:"Potvrdenie vypršalo alebo nesedí. Nájdi účet znova.",changed:"Účet sa medzitým zmenil alebo už neexistuje. Nájdi ho znova.",auth:"Skontroluj správcovský kľúč.",rate:"Príliš veľa pokusov. Chvíľu počkaj.",locked:"Prístup je dočasne zablokovaný."})[k]||"Operáciu sa nepodarilo overiť.";
function eraseClear(){eraseTicket=null;$( "erasePlayerReview").hidden=true;$( "erasePlayerConfirm").value="";$( "erasePlayerExecute").disabled=true;$( "erasePlayerInfo").textContent="";}
function eraseInvalidate(){eraseSeq++;eraseClear();$( "erasePlayerStatus").textContent="";}
$("erasePlayerTarget").addEventListener("input",eraseInvalidate);$("k").addEventListener("input",eraseInvalidate);
$("erasePlayerCancel").onclick=()=>{eraseInvalidate();$("erasePlayerTarget").focus()};
$("erasePlayerConfirm").oninput=()=>{$("erasePlayerExecute").disabled=eraseBusy||!eraseTicket||$("erasePlayerConfirm").value.trim()!=="ZMAZAŤ "+eraseTicket.pid};
$("erasePlayerLookup").onsubmit=async e=>{
 e.preventDefault();if(eraseBusy)return;
 eraseClear();const seq=++eraseSeq,out=$("erasePlayerStatus");
 out.textContent="Hľadám presnú zhodu…";
 try {
  const j=await A({erasePlayer:"prepare",target:$("erasePlayerTarget").value.trim()});
  if(seq!==eraseSeq)return;
  if(!j.ok){out.textContent=eraseError(j.error);return}
  const a=j.account, localDate=t=>t?new Date(t).toLocaleDateString("sk-SK",{timeZone:"Europe/Bratislava"}):"—";
  eraseTicket={nonce:j.nonce,pid:a.pid,expires:j.expires};
  $("erasePlayerInfo").textContent=["Verejné ID: "+a.pid,"Prezývka: "+(a.nick||"bez prezývky"),"Vytvorený: "+localDate(a.created),"Overené typy: "+a.types,"E-mailová záloha: "+(a.linked?"áno":"nie"),"Detský profil: "+(a.kid?"áno":"nie")].join(NL);
  $("erasePlayerLabel").textContent="Na potvrdenie napíš ZMAZAŤ "+a.pid;
  $("erasePlayerTarget").value="";$("erasePlayerReview").hidden=false;
  out.textContent="Skontroluj verejné ID. Potvrdenie platí päť minút.";
  $("erasePlayerConfirm").focus();
 }catch(e){if(seq===eraseSeq)out.textContent="Spojenie so serverom zlyhalo."}
};
$("erasePlayerReview").onsubmit=async e=>{
 e.preventDefault();const p=eraseTicket,confirm=$("erasePlayerConfirm").value.trim(),out=$("erasePlayerStatus");
 if(eraseBusy||!p||confirm!=="ZMAZAŤ "+p.pid)return;
 if(Date.now()>=p.expires){eraseClear();out.textContent=eraseError("confirm");return}
 eraseBusy=true;const seq=++eraseSeq;
 for(const id of ["erasePlayerExecute","erasePlayerPrepare","erasePlayerCancel","erasePlayerTarget","erasePlayerConfirm","k"])$(id).disabled=true;
 out.textContent="Mažem jeden overený účet…";
 try {
  const j=await A({erasePlayer:"execute",nonce:p.nonce,confirm});
  if(seq!==eraseSeq)return;
  if(j.ok&&j.pid===p.pid){eraseClear();out.textContent="Účet "+p.pid+" je odstránený z aktívnej hry.";out.tabIndex=-1;out.focus()}
  else {out.textContent=eraseError(j.error);if(j.error==="confirm"||j.error==="changed")eraseClear()}
 }catch(e){out.textContent="Výmaz sa nepodarilo potvrdiť. Zopakuj rovnaké potvrdenie pred vypršaním."}
 finally {eraseBusy=false;for(const id of ["erasePlayerPrepare","erasePlayerCancel","erasePlayerTarget","erasePlayerConfirm","k"])$(id).disabled=false;$("erasePlayerConfirm").oninput()}
};
let wipeNonce="";
$("wipePreview").onclick=async()=>{
  wipeNonce="";$("wipeExecute").disabled=true;$("wipeInfo").textContent="Kontrolujem…";
  try{const r=await fetch("/api/admin",{method:"POST",headers:H(),body:JSON.stringify({resetAction:"prepare",key:$("k").value})}),j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||r.status);
    wipeNonce=j.nonce;$("wipeInfo").textContent="Pripravené na nezvratné zmazanie: "+j.users+" účtov, "+j.cards+" serverových kartičiek. Potvrdenie platí päť minút."; $("wipeExecute").disabled=false;
  }catch(e){$("wipeInfo").textContent="Chyba: "+e.message}
};
$("wipeExecute").onclick=async()=>{
  if(!wipeNonce)return;
  const text=prompt("NAPÍŠ PRESNE: VYMAZAT VSETKY DATA");
  if(text!=="VYMAZAT VSETKY DATA")return;
  if(!confirm("Naozaj navždy odstrániť údaje VŠETKÝCH hráčov?"))return;
  $("wipeExecute").disabled=true;
  try{const r=await fetch("/api/admin",{method:"POST",headers:H(),body:JSON.stringify({resetAction:"execute",nonce:wipeNonce,confirm:text,key:$("k").value})}),j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||r.status);
    $("wipeInfo").textContent="✅ Reset vykonaný. Nová sezóna: "+j.epoch+". Hráči sa po obnovení appky začnú od nuly.";
  }catch(e){$("wipeInfo").textContent="Reset zlyhal: "+e.message}finally{wipeNonce=""}
};
$("ov").onclick=async()=>{o.textContent="…";const j=await A({nick:$("nk").value});o.textContent=(j.overenie||[]).map(x=>"Overených typov: "+x.karticky+"\\n"+x.mavnutia.map(m=>new Date(m.t).toLocaleString("sk-SK")+" · "+(m.type||"?")+" · "+(m.el==null?"?":Math.round(m.el)+"°")+" · "+(m.ok?"✓ overené":"✗ "+m.why)).join("\\n")).join("\\n\\n")||"Hráč sa nenašiel."};</script></body></html>`;
  // 🔐 skript správy ako samostatný súbor – stránka nepovoľuje vložené skripty (ochrana admin kľúča pred XSS)
  const i = html.indexOf("<script>"), j = html.indexOf("</script>", i);
  if (asScript) return new Response(html.slice(i + 8, j), {headers: {"Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}});
  return new Response(html.slice(0, i) + '<script src="/admin.js"></script>' + html.slice(j + 9), {headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"}});
}
// jednoduchý limit v pamäti inštancie (prvá línia obrany pred zahltením)
const ISO = new Map();
function isoRate(k, perMin) {
  k = k.replace(/[0-9a-f:]{3,}$/i, ip => ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip);
  const w = Math.floor(Date.now() / 60e3), r = ISO.get(k);
  if (ISO.size > 20000) { let i = 0; for (const key of ISO.keys()) { ISO.delete(key); if (++i > 5000) break; } }
  if (!r || r.w !== w) { ISO.delete(k); ISO.set(k, {w, n: 1}); return true; } return ++r.n <= perMin;
}
/* 🔗 pekný náhľad odkazu (WhatsApp, Messenger, Instagram) + presmerovanie do appky */
const APP_URL = "https://cotoleti.app/";
const OGI = "https://cotoleti.app/og/";
const he = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
function b64json(s) { try { const b = atob(String(s).replace(/-/g, "+").replace(/_/g, "/")); return JSON.parse(decodeURIComponent(Array.from(b, c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join(""))); } catch (e) { return null; } }
async function sharePage(url, env, ctx) {
  const [, , kind, raw = ""] = url.pathname.split("/"), data = raw.slice(0, 1500);
  const nm = v => cleanName(v, 20) || "Kamarát";
  let title = "Čo to letí? · Kartičky zo skutočných preletov", desc = "Zamávaj skutočnému lietadlu. Získaj jeho kartičku.", img = "c/b738-v79", hash = "";
  let cardPreview = false;
  if (kind === "v" && /^[\w-]+$/.test(data)) { const j = b64json(data) || {}; hash = "vyzva=" + data; img = "vyzva";
    title = `⚔️ ${nm(j.n)} ťa vyzýva!`; desc = `Má ${Number(j.t) | 0} kartičiek lietadiel a ${Number(j.p) | 0} bodov. Prekonáš to?`; }
  else if (kind === "k" && /^[\w-]+$/.test(data)) { const j = b64json(data) || {}; hash = "kd=" + data; img = "duel";
    title = `🃏 ${nm(j.n)} ťa vyzýva na súboj kartičiek`; desc = "3 kolá, 3 lietadlá. Ktoré je rýchlejšie, väčšie, ďalej doletí? Trúfneš si?"; }
  else if (kind === "t" && /^[A-Z0-9]{6}$/.test(data)) { hash = "tim=" + data; img = "team"; let n = "";
    try { if (env.SKY) n = (await (await env.SKY.get(env.SKY.idFromName("slovensko")).fetch("https://do/api/tname?c=" + data)).json()).name; } catch (e) {}
    title = `👥 Pridaj sa do tímu${n ? " „" + n + "“" : ""}`; desc = "Mávame lietadlám a bojujeme o 1. miesto na Slovensku ✈️"; }
  else if (kind === "l" && /^[A-Z0-9]{2,8}$/i.test(data)) { const n = url.searchParams.get("n"); hash = "let=" + data.toUpperCase() + (n ? "&n=" + encodeURIComponent(nm(n)) : ""); img = "let";
    title = `✈️ ${n ? nm(n) + " je na ceste" : "Let " + data.toUpperCase()} – zamávaj, keď poletí nad tebou`; desc = "Upozorníme ťa, keď bude nad tebou. Vyjdi von a zamávaj 👋"; }
  else if (kind === "santa") { hash = "santa"; img = "santa"; const m0 = cleanName(url.searchParams.get("m"), 24) || "", m = TOWNS.some(x => x[0] === m0) ? m0 : ""; let t = String(url.searchParams.get("cas") || url.searchParams.get("t") || "").replace(/[^0-9:]/g, "").slice(0, 5); if (!/^(1[5-9]|2[0-2]):[0-5][0-9]$/.test(t)) t = "";
    title = m && t ? `🎅 ${m}: Santa preletí 24. 12. o ${t}` : "🎅 Santa nad Slovenskom"; desc = m && t ? "A potom každých 12 minút. Nastavte si budík a mávajte spolu." : "24. 12. od 15:00 preletí nad každým z nás. Zamávaj mu!"; }
  else if (kind === "p" && /^[0-9a-f]{6}$/.test(data)) { hash = "p=" + data; const q = k => { const v = cleanName(url.searchParams.get(k), 24) || ""; return k === "m" ? (TOWNS.some(t => t[0] === v) ? v : "") : /^[\p{L} .'-]{2,24}$/u.test(v) ? v : ""; }; const c = (url.searchParams.get("c") || "").replace(/[^A-Z0-9]/gi, "").slice(0, 8), dd = q("d"), m = q("m");
    title = `✈️ ${m ? m + ": práve letí" : "Práve letí"} ${c || "lietadlo"}${dd ? " → " + dd : ""}`; desc = "A čo letí nad tebou? Pozri hore."; }
  else if (kind === "c" && /^[A-Z0-9]{2,5}$/.test(data)) {
    const pilot = {B738: "Boeing 737-800", AT76: "ATR 72-600", A388: "Airbus A380", A320: "Airbus A320", B38M: "Boeing 737 MAX 8", E190: "Embraer E190"};
    const name = pilot[data] || TYPES_SRV[data] || data;
    img = pilot[data] ? "c/" + data.toLowerCase() + "-v79" : "c/c-" + tierOf(data);
    hash = "karta=" + data;
    title = name + " · Čo to letí?";
    cardPreview = true;
  }
  else if (kind === "g" && /^[A-Za-z0-9]{6,8}$/.test(data)) { hash = "dar=" + data; img = "gift"; const ty = String(url.searchParams.get("ty") || "").replace(/[^A-Z0-9]/g, "").slice(0, 5);
    title = `🎁 ${nm(url.searchParams.get("n"))} ti posiela kartičku${ty ? " " + (TYPES_SRV[ty] || ty) : ""}`; desc = "Otvor ju v appke Čo to letí? – a keď lietadlu sám zamávaš, bude celá tvoja."; }
  else if (kind === "rok") { hash = "rok"; img = "m/rok"; title = `🇸🇰 Slovensko ${new Date().getUTCMonth() < 1 ? new Date().getUTCFullYear() - 1 : new Date().getUTCFullYear()} na oblohe`; desc = "Koľkokrát sme zamávali, ktoré lietadlo bolo najobľúbenejšie a ktorý kraj vyhral? Pozri súhrn roka."; }
  // obrázok s mestom pre veľké mestá (pripravené v og/m/)
  { const m = cleanName(url.searchParams.get("m"), 24) || ""; if ((kind === "santa" || kind === "p") && BIG_TOWNS.includes(m)) img = "m/" + (kind === "santa" ? "santa-" : "let-") + m.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-"); }
  // v226: český náhľad (zdieľal hráč s appkou po česky, alebo krátky odkaz cotoleti.app/cz)
  const cs = url.searchParams.get("l") === "cs" || url.pathname === "/cz" || url.pathname === "/ttcz";
  // v239: označené odkazy z TikToku – appka anonymne spočíta, koľko nových ľudí prišlo a koľkí zamávali
  const src = url.pathname === "/tt" ? "tt" : url.pathname === "/ttcz" ? "ttcz" : url.pathname === "/z" ? "z" : "";
  if (cs) {
    const CZ = {v: [`⚔️ ${nm(b64json(data)?.n)} tě vyzývá!`, "Zkusíš ho překonat ve sbírce kartiček letadel?"],
      k: [`🃏 ${nm(b64json(data)?.n)} tě vyzývá na souboj kartiček`, "3 kola, 3 letadla. Které je rychlejší, větší, doletí dál? Troufneš si?"],
      t: ["👥 Přidej se do týmu", "Máváme letadlům a soupeříme o 1. místo ✈️"],
      l: [title.replace(/je na ceste/, "je na cestě").replace(/zamávaj, keď poletí nad tebou/, "zamávej, až poletí nad tebou"), "Dáme ti vědět, až bude nad tebou. Vyjdi ven a zamávej 👋"],
      p: [title.replace("práve letí", "právě letí").replace("Práve letí", "Právě letí").replace("lietadlo", "letadlo"), "A co letí nad tebou? Podívej se nahoru."],
      g: [`🎁 ${nm(url.searchParams.get("n"))} ti posílá kartičku`, "Otevři ji v appce Co to letí? – a až letadlu sám zamáváš, bude celá tvoje."],
      c: [title.replace("Čo to letí?", "Co to letí?"), desc]};
    const hit = CZ[kind];
    if (hit) { title = hit[0]; desc = hit[1]; }
    else if (kind !== "santa" && kind !== "rok") { title = "Co to letí? · Kartičky ze skutečných přeletů"; desc = "Zamávej skutečnému letadlu nad hlavou a získej jeho kartičku. Zdarma, bez registrace."; }
  }
  const r = /^[A-Za-z0-9]{16}$/.test(url.searchParams.get("r") || "") ? url.searchParams.get("r") : "";
  // v245: priama pozvánka (/s/x/) nesie aj kľúč kamarátstva
  const fk = r && kind === "x" && /^[A-Za-z0-9]{10}$/.test(url.searchParams.get("k") || "") ? url.searchParams.get("k") : "";
  const q0 = [r ? "r=" + r : "", fk ? "k=" + fk : "", cs ? "l=cs" : "", src ? "s=" + src : ""].filter(Boolean).join("&");
  const to = APP_URL + (q0 ? "?" + q0 : "") + (hash ? "#" + hash : "");
  const html = `<!doctype html><html lang="${cs ? "cs" : "sk"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${he(title)}</title>
<meta property="og:title" content="${he(title)}"><meta property="og:description" content="${he(desc)}"><meta property="og:image" content="${OGI + img}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:url" content="${he(cardPreview ? url.origin + url.pathname : url.href)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${cs ? "Co to letí?" : "Čo to letí?"}"><meta name="twitter:card" content="summary_large_image">
${cardPreview ? "" : `<meta http-equiv="refresh" content="0;url=${he(to)}">`}<style>body{background:#0d1430;color:#fff;font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:540px;padding:24px;text-align:center}img{display:block;width:100%;height:auto;border-radius:16px}h1{font-size:clamp(1.4rem,5vw,2rem)}a{display:inline-flex;align-items:center;min-height:44px;color:#6dffc7}</style></head>
<body><main>${cardPreview ? `<h1>${he(title)}</h1><img width="1200" height="630" src="${OGI + img}.jpg" alt=""><p>${he(desc)}</p>` : ""}<a href="${he(to)}">${cardPreview ? (cs ? "Podívat se na kartičku v Atlasu" : "Pozrieť kartičku v Atlase") : cs ? "Otevřít Co to letí?" : "Otvoriť Čo to letí?"}</a></main></body></html>`;
  return new Response(html, {headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src https:"}});
}

// 🔐 CORS len pre vlastné adresy appky (iné weby nemôžu cez prehliadač čerpať naše API a limity)
const ORIGINS = ["https://cotoleti.app", "https://slovakiana.github.io", "https://cotoleti-app.radovan-kudela.workers.dev"];
function corsOrigin(req, env) {
  const o = req.headers.get("Origin") || "";
  if (!o) return "";
  if (ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return o;
  return String(env.EXTRA_ORIGINS || "").split(/[\s,]+/).filter(Boolean).includes(o) ? o : "-";
}
function withCors(res, origin) {
  if (!origin || !res || !res.headers.has("Access-Control-Allow-Origin")) return res;
  try {
    const out = new Response(res.body, res);
    if (origin === "-") out.headers.delete("Access-Control-Allow-Origin"); else out.headers.set("Access-Control-Allow-Origin", origin);
    out.headers.append("Vary", "Origin");
    return out;
  } catch (e) { return res; }
}
export default {
  async fetch(req, env, ctx) {
    const origin = corsOrigin(req, env);
    return withCors(await this.route(req, env, ctx), origin);
  },
  async route(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, {headers: CORS});
    const url = new URL(req.url);
    // v246: http → https (bez neho nejde poloha ani inštalácia a vyhľadávač by videl dve adresy)
    if (url.protocol === "http:" && /^(www\.)?cotoleti\.app$/.test(url.hostname) && (req.method === "GET" || req.method === "HEAD")) return Response.redirect("https://cotoleti.app" + url.pathname + url.search, 301);
    // v175: www.cotoleti.app → cotoleti.app (jedna adresa appky, odkazy s „www“ z Facebooku fungujú)
    if (url.hostname === "www.cotoleti.app") return Response.redirect("https://cotoleti.app" + url.pathname + url.search, 301);
    if (url.pathname === "/api/ver") return json({v: VERSION}, 200, {"Cache-Control": "public, max-age=60"});
    if ((url.pathname === "/api/ev" || url.pathname === "/api/err") && ROBOT_UA.test(req.headers.get("user-agent") || "")) return json({ok: true});
    if (url.pathname.startsWith("/api/")) {
      if (!env.SKY) return json({error: "no sky"}, 503);
      if (req.method !== "GET" && req.method !== "POST") return json({error: "method"}, 405, {Allow: "GET, POST, OPTIONS"});
      const ip = req.headers.get("cf-connecting-ip") || "";
      if (!isoRate("api:" + ip, 3000) || (url.pathname === "/api/xfer" && !isoRate("xfer:" + ip, 20)))
        return json({error: "rate"}, 429, {"Retry-After": "30"});
      const h = new Headers();
      for (const [k, v] of req.headers) if (!k.toLowerCase().startsWith("x-cc-")) h.set(k, v);
      h.set("x-cc-ip", req.headers.get("cf-connecting-ip") || "");
      h.set("x-cc-country", (req.cf && req.cf.country) || "");
      h.set("x-cc-asn", String((req.cf && req.cf.asn) || ""));
      if (req.cf && req.cf.latitude) { h.set("x-cc-lat", String(req.cf.latitude)); h.set("x-cc-lon", String(req.cf.longitude)); }
      let payload;
      if (req.method === "POST") {
        const large = ["/api/xfer", "/api/account/finish", "/api/account/backup", "/api/pair/approve", "/api/pair/sync", "/api/sub", "/api/subopt"].includes(url.pathname);
        try { payload = await boundedBody(req, large ? TRANSFER_BODY_BYTES : API_BODY_BYTES); }
        catch (e) { return json({error: "bad"}, 400); }
        if (payload === null) return json({error: "big"}, 413);
        if (!objectJSON(payload)) return json({error: "bad"}, 400);
        h.delete("content-length");
      }
      const fwd = new Request(req.url, {method: req.method, headers: h, body: payload});
      // ⚡ verejné odpovede bez osobných údajov z okrajovej cache Cloudflare (menej práce pre Durable Object)
      const EDGE = {"/api/planes": 5, "/api/over": 8, "/api/radar-flight": 8, "/api/weekly": 300, "/api/heat": 600, "/api/specials": 600, "/api/year": 600, "/api/cardstat": 300, "/api/tname": 600, "/api/flight": 60, "/api/flights": 60};
      const ttl = typeof caches !== "undefined" && caches.default && ctx && req.method === "GET" && !url.searchParams.has("id") ? EDGE[url.pathname] : 0;
      let ck = null;
      if (ttl) {
        const cu = new URL(url.origin + url.pathname); const ks = [...url.searchParams.keys()].sort();
        for (const k of ks) { let v = url.searchParams.get(k); if (k === "lat" || k === "lon") v = (Math.round(Number(v) * 50) / 50).toFixed(2); cu.searchParams.set(k, v); }
        ck = new Request(cu.toString()); const hit = await caches.default.match(ck).catch(() => null); if (hit) return hit;
      }
      try {
        const r = await env.SKY.get(env.SKY.idFromName("slovensko")).fetch(fwd);
        // radar: TTL podľa veku snímky (staršia ako 15 s sa necacheuje), ostatné podľa tabuľky
        const snapAge = Number(r.headers.get("X-Snapshot-Age"));
        const edgeTtl = url.pathname !== "/api/planes" ? ttl : Number.isFinite(snapAge) && snapAge < 15e3 ? Math.max(1, Math.min(ttl, Math.floor((25e3 - snapAge) / 1000))) : 0;
        if (ck && r.status === 200 && edgeTtl) { const out = new Response(r.body, r); out.headers.set("Cache-Control", "public, max-age=" + edgeTtl); ctx.waitUntil(caches.default.put(ck, out.clone()).catch(() => {})); return out; }
        return r;
      }
      catch (e) { return json({error: "busy"}, 503, {"Retry-After": "20"}); }
    }
    if (url.pathname === "/admin") return adminPage();
    if (url.pathname === "/admin.js") return adminPage(true);
    if (["/cz", "/tt", "/ttcz", "/z"].includes(url.pathname)) return sharePage(url, env, ctx);
    if (url.pathname.startsWith("/s/")) {
      // náhľady pre WhatsApp/Facebook/Telegram chodia z mála IP – tie nebrzdíme (pri virálnej vlne by odkazy ostali bez obrázka)
      const bot = /facebookexternalhit|facebot|WhatsApp|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|Applebot|SkypeUriPreview|viber/i.test(req.headers.get("user-agent") || "");
      if (!bot && !isoRate("s:" + (req.headers.get("cf-connecting-ip") || ""), 60)) return new Response("pomalšie", {status: 429}); return sharePage(url, env, ctx); }
    const raw = url.searchParams.get("url");
    if (!raw) {
      if (env.ASSETS) {
        const r = await env.ASSETS.fetch(req), h = new Headers(r.headers);
        h.set("X-Content-Type-Options", "nosniff");
        h.set("Referrer-Policy", "strict-origin-when-cross-origin");
        h.set("X-Frame-Options", "DENY");
        h.set("Permissions-Policy", "geolocation=(self), camera=(self), microphone=(self)");
        h.set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: data:; connect-src 'self' https:; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
        return new Response(r.body, {status: r.status, headers: h});
      }
      return new Response("Čo to letí? server beží ✈️", {headers: CORS});
    }
    const origin = req.headers.get("origin");
    if (!isoRate("px:" + (req.headers.get("cf-connecting-ip") || ""), 300)) return new Response("pomalšie", {status: 429, headers: {...CORS, "Retry-After": "30"}});
    if (origin && !APP_ORIGINS.includes(origin)) return new Response("nepovolené", {status: 403, headers: CORS});
    let t;
    try { t = new URL(raw); } catch (e) { return new Response("zlá adresa", {status: 400, headers: CORS}); }
    const PATHS = {"api.adsbdb.com": /^\/v0\//, "celestrak.org": /^\/NORAD\/elements\/gp\.php$/, "api.open-meteo.com": /^\/v1\/forecast$/};
    if (t.protocol === "https:" && t.hostname === "api.adsb.lol" && !t.search && env.SKY) {
      const point = /^\/v2\/point\/(-?[0-9.]+)\/(-?[0-9.]+)\/([0-9]+)$/.exec(t.pathname);
      const call = /^\/v2\/callsign\/([A-Z]{3}[0-9]{1,4}[A-Z]?)$/.exec(t.pathname);
      if (point || call) {
        const query = new URLSearchParams(point ? {lat: point[1], lon: point[2], r: point[3]} : {cs: call[1]});
        const path = point ? "/api/planes" : "/api/radar-flight";
        return env.SKY.get(env.SKY.idFromName("slovensko")).fetch(new Request("https://do" + path + "?" + query,
          {headers: {"x-cc-ip": req.headers.get("cf-connecting-ip") || ""}}));
      }
    }
    if (t.protocol !== "https:" || !ALLOW.includes(t.hostname) || !PATHS[t.hostname].test(t.pathname)) return new Response("nepovolené", {status: 403, headers: CORS});
    try {
      const r = await fetch(t, {redirect: "manual", signal: AbortSignal.timeout(6000), headers: {"User-Agent": "cotoleti-app (github.com/Slovakiana/cotoleti-app)"}, cf: {cacheTtl: t.hostname === "celestrak.org" ? 3600 : t.hostname === "api.adsbdb.com" || t.hostname === "www.airport-data.com" ? 86400 : t.hostname === "api.open-meteo.com" ? 900 : 8, cacheEverything: true}});
      const h = new Headers(CORS);
      h.set("Content-Type", t.hostname === "celestrak.org" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8");
      h.set("X-Content-Type-Options", "nosniff");
      h.set("Content-Security-Policy", "sandbox; default-src 'none'");
      h.set("Cache-Control", "no-store");
      return new Response(r.body, {status: r.status, headers: h});
    } catch (e) {
      return json({error: "upstream"}, 502);
    }
  },
  async scheduled(event, env, ctx) {
    if (env.SKY) ctx.waitUntil((async () => {
      const response = await env.SKY.get(env.SKY.idFromName("slovensko")).fetch("https://do/cron");
      if (!response.ok) throw Error("cron HTTP " + response.status);
    })());
  }
};
