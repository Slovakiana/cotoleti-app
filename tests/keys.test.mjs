// ARCH-03: každý kľúč v pamäti mobilu (ctl_*) musí mať jasné miesto:
//  • PKEYS (js/ui.js) – patrí hráčovi/profilu, pri prepnutí rodinného profilu sa vymení,
//  • DEVICE nižšie – patrí zariadeniu (nastavenia, poloha, technické stavy).
// Nový kľúč bez zaradenia = test zlyhá (predtým sa kvôli tomu miešali profily).
import {readFileSync, readdirSync} from "node:fs";
import assert from "node:assert/strict";

const DEVICE = ["ctl_forget_intents", "ctl_lgCap", "ctl_account_rollout", "ctl_moveIn", "ctl_backupNudge", "ctl_tomorrowSeen", "ctl_tomorrowPick", "ctl_day2", "ctl_moved", "ctl_moveLater", "ctl_inviteNudge", "ctl_verSeen", "ctl_backupT", "ctl_backupHint", "ctl_htab", "ctl_arcal", "ctl_big", "ctl_edHint", "ctl_ev", "ctl_use", "ctl_first", "ctl_guess", "ctl_guardReload", "ctl_ui1", "ctl_skyLog", "ctl_data", "ctl_units", "ctl_skylock", "ctl_iosHaptic", "ctl_light", "ctl_northUp", "ctl_hSort", "ctl_logPrinted", "ctl_reveal", "ctl_gesture", "ctl_sfx", "ctl_swSnd","ctl_swDay","ctl_swVoice","ctl_swFactSeen","ctl_letLang", "ctl_lang", "ctl_pairView", "ctl_pairOn", "ctl_ntp", "ctl_wkp", "ctl_huntp", "ctl_pushLang", "ctl_pairKey", "ctl_pushAuto", "ctl_pushAutoS","ctl_swAuto", "ctl_flights", "ctl_sun", "ctl_inappX",
  "ctl_keepHint", "ctl_lastDay", "ctl_lastSky", "ctl_manual", "ctl_momMini", "ctl_night", "ctl_noinst", "ctl_noinstT", "ctl_onb",
  "ctl_onbT", "ctl_p", "ctl_pos", "ctl_profs", "ctl_radarTap", "ctl_radius", "ctl_recCel", "ctl_ref", "ctl_reset_epoch", "ctl_src", "ctl_demo", "ctl_shareAsk", "ctl_calmTold",
  "ctl_santatest", "ctl_spec", "ctl_storage_recovery", "ctl_storage_version", "ctl_tle", "ctl_transfer_pending", "ctl_vib",
  "ctl_voice", "ctl_vych", "ctl_weekNudge", "ctl_visits", "ctl_pushCard", "ctl_pushHunt", "ctl_staleReload"];

const dir = new URL("../js/", import.meta.url), used = new Map();
for (const f of readdirSync(dir).filter(f => f.endsWith(".js")))
  for (const m of readFileSync(new URL(f, dir), "utf8").matchAll(/["`](ctl_[A-Za-z0-9_]+)["`]/g)) used.set(m[1], f);
const ui = readFileSync(new URL("ui.js", dir), "utf8");
const PKEYS = [...ui.match(/const PKEYS=(\[[^\]]*\])/)[1].matchAll(/"(ctl_[^"]+)"/g)].map(m => m[1]);
const both = PKEYS.filter(k => DEVICE.includes(k));
assert.deepEqual(both, [], "kľúč nemôže patriť profilu aj zariadeniu");
const missing = [...used.keys()].filter(k => !PKEYS.includes(k) && !DEVICE.includes(k)).map(k => k + " (" + used.get(k) + ")");
assert.deepEqual(missing, [], "Nezaradené kľúče – pridaj ich do PKEYS (hráč) alebo DEVICE (zariadenie):\n" + missing.join("\n"));
// záloha účtu nesmie obsahovať kľúče zariadenia
const acc = readFileSync(new URL("account.js", dir), "utf8");
const backup = [...acc.match(/const ACCOUNT_BACKUP_KEYS = (\[[\s\S]*?\]);/)[1].matchAll(/"(ctl_[^"]+)"/g)].map(m => m[1]);
assert.deepEqual(backup.filter(k => DEVICE.includes(k)), [], "záloha obsahuje nastavenia zariadenia");
console.log(`✓ ${used.size} kľúčov: ${PKEYS.length} hráč, ${DEVICE.length} zariadenie`);
