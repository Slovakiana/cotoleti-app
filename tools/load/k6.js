// k6: záťažový test servera. Spúšťa sa LEN ručne (Actions → Záťažový test), nikdy automaticky.
// Predvolene 20 virtuálnych hráčov na 1 min – radar ide zo zdieľanej snímky a okrajovej cache, kľúč adsb.lol sa nečerpá.
import http from "k6/http";
import {check, sleep} from "k6";
const BASE = __ENV.BASE || "https://cotoleti-app.radovan-kudela.workers.dev";
export const options = {vus: Number(__ENV.VUS || 20), duration: __ENV.DURATION || "1m",
  thresholds: {http_req_failed: ["rate<0.05"], http_req_duration: ["p(95)<1500"]}};
const SPOTS = [[48.15, 17.11], [48.72, 21.26], [49.22, 18.74], [48.74, 19.15], [48.31, 18.08]];
export default function () {
  const [la, lo] = SPOTS[Math.floor(Math.random() * SPOTS.length)];
  const r = http.get(`${BASE}/api/planes?lat=${la}&lon=${lo}&r=40`, {tags: {name: "planes"}});
  check(r, {"radar odpovedá": x => x.status === 200 || x.status === 503});
  if (Math.random() < 0.1) check(http.get(`${BASE}/api/health`, {tags: {name: "health"}}), {"health 200": x => x.status === 200});
  sleep(10);
}
