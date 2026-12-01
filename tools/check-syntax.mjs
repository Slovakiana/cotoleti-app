// esbuild: overí, že syntax všetkých skriptov appky zvládne Safari 15 (iPhone so starším iOS).
// Nič nezbaľuje ani nemení – len prekladá do pamäte a hlási chyby.
import {transform} from "esbuild";
import {readFileSync, readdirSync} from "node:fs";
const root = new URL("../", import.meta.url), files = [...readdirSync(new URL("js/", root)).filter(f => f.endsWith(".js")).map(f => "js/" + f), "sw.js"];
let bad = 0;
for (const f of files) {
  try { await transform(readFileSync(new URL(f, root), "utf8"), {loader: "js", target: ["safari15", "ios15", "chrome100"], logLevel: "silent"}); }
  catch (e) { bad++; console.log("✗", f, e.errors?.map(x => `${x.location?.line}: ${x.text}`).join("; ")); }
}
try { await transform(readFileSync(new URL("server/worker.js", root), "utf8"), {loader: "js", format: "esm", target: "es2022", logLevel: "silent"}); }
catch (e) { bad++; console.log("✗ server/worker.js", e.errors?.map(x => `${x.location?.line}: ${x.text}`).join("; ")); }
console.log(bad ? `✗ ${bad} súborov má syntax, ktorú Safari 15 nepozná` : `✓ syntax ${files.length + 1} súborov zvládne Safari 15`);
process.exit(bad ? 1 : 0);
