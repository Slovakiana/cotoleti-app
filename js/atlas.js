"use strict";

const atlasRankDialog = $("atlasRankDialog");
let nationalAtlas, atlasRankRequest, atlasRankRetry = 0, atlasAward, atlasCardType = "";
// rozsah v okne Atlasu: celé Slovensko (predvolené) alebo môj kraj
let atlasScope = "sk", atlasRegion = null, atlasFromHangar = false;
const atlasPoints = n => nf(n) + " " + pl(n, "atlasový bod", "atlasové body", "atlasových bodov");
const atlasTypes = n => nf(n) + " " + pl(n, "typ", "typy", "typov");

function atlasRankLabel(mine, place = "na Slovensku") {
  if (!mine) return "Získaj svoje miesto v rebríčku";
  return nf(mine.rank) + ". miesto " + place;
}

function atlasRivalLabel(mine) {
  if (!mine) return "Prvý overený typ ťa zaradí do rebríčka.";
  if (mine.rank === 1) return mine.tied ? "Delíš sa o vedenie." : "Vedieš Atlas Slovenska.";
  return "O " + atlasPoints(mine.gap + 1) + " predbehneš najbližšieho súpera.";
}

function renderAtlasRows(id, rows) {
  const list = $(id);
  const elements = rows.map(row => {
    const li = document.createElement("li");
    const rank = document.createElement("strong"), name = document.createElement("span");
    const points = document.createElement("span");
    rank.textContent = nf(row.rank) + ".";
    name.className = "atlas-rank-name";
    name.textContent = row.me ? "Ty" : KID() ? "Zberateľ" : row.nick;
    points.className = "atlas-rank-points";
    points.textContent = nf(row.sc) + " b";
    if (row.me) li.dataset.me = "";
    li.append(rank, name, points);
    if (!KID() && !row.me && row.nick && row.nick !== "Spotter") {
      const report = document.createElement("button");
      report.className = "rep";
      report.type = "button";
      report.textContent = "🚩";
      report.setAttribute("aria-label", "Nahlásiť meno: " + row.nick);
      report.onclick = () => {
        atlasRankDialog.close();
        reportName(row.nick, report);
      };
      li.append(report);
    }
    return li;
  });
  list.replaceChildren(...elements);
}

function renderAtlasScope() {
  $("atlasScope").querySelectorAll("button[data-scope]").forEach(button => {
    const on = button.dataset.scope === atlasScope;
    button.classList.toggle("on", on);
    button.setAttribute("aria-pressed", String(on));
  });
}

function renderAtlasRank() {
  const national = nationalAtlas?.data?.me;
  $("goAtlasPlace").textContent = national ? nf(national.rank) + ". miesto" : "Zberatelia typov";
  renderAtlasScope();
  const regional = atlasScope === "region";
  const board = regional ? atlasRegion?.data : nationalAtlas?.data, mine = board?.me;
  if (!atlasRankDialog.open || !board) return;
  const place = regional ? "v tvojom kraji" : "na Slovensku";
  const top = board.top || [];
  $("atlasRankStatus").textContent = top.length ? "" : "Prvý overený typ otvorí rebríček Slovenska.";
  $("atlasLeaders").hidden = !top.length;
  $("atlasMine").hidden = false;
  $("atlasAll").hidden = top.length <= 3;
  $("atlasMineText").textContent = mine
    ? atlasRankLabel(mine, place) + " · " + atlasTypes(mine.n) + " · " + atlasPoints(mine.sc) + ". " + atlasRivalLabel(mine)
    : atlasRivalLabel(null);
  renderAtlasRows("atlasPodium", top.slice(0, 3));
  renderAtlasRows("atlasNearby", board.nearby || []);
  renderAtlasRows("atlasRest", top.slice(3));
  useMark("national_atlas");
  if(atlasFromHangar)useMark("atlas_loaded");
}

function refreshAtlasRank(force = false) {
  if (!SOC.api || !navigator.onLine || (!force && !SOC.authVerified)) return Promise.resolve(null);
  const owner = SOC.authVerified ? SOC.cid : "";
  if (atlasRankRequest) return force ? atlasRankRequest.then(() => refreshAtlasRank(true)) : atlasRankRequest;
  if (!force && nationalAtlas?.owner === owner && Date.now() - nationalAtlas.time < 120000) {
    return Promise.resolve(nationalAtlas.data);
  }
  if (!force && Date.now() < atlasRankRetry) return Promise.resolve(null);
  const request = owner ? apiPost("/api/atlasy", {k: ""}) : apiRequest(SOC.api + "/api/atlasy", {cache: "no-store"});
  atlasRankRequest = request.then(async response => {
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.top)) throw Error("atlas");
    nationalAtlas = {owner, time: Date.now(), data};
    atlasRankRetry = 0;
    renderAtlasRank();
    return data;
  }).catch(() => {
    atlasRankRetry = Date.now() + 30000;
    if (atlasRankDialog.open && atlasScope === "sk") {
      $("atlasRankStatus").textContent = nationalAtlas ? "Zobrazuje sa posledné uložené poradie. Obnovenie zlyhalo." : "Poradie sa teraz nepodarilo obnoviť.";
      $("atlasRankRetry").hidden = false;
    }
    return null;
  }).finally(() => { atlasRankRequest = null; });
  return atlasRankRequest;
}

function refreshAtlasRegion() {
  const kraj = S.pos ? krajOf(S.pos) : "XX";
  if (!SOC.api || !navigator.onLine) return;
  if (kraj === "XX") {
    $("atlasRankStatus").textContent = "Kraj zistíme z polohy GPS na Slovensku.";
    return;
  }
  if (atlasRegion?.kraj === kraj && Date.now() - atlasRegion.time < 120000) { renderAtlasRank(); return; }
  $("atlasRankStatus").textContent = "Načítavam poradie v kraji…";
  const request = SOC.authVerified ? apiPost("/api/atlasy", {k: kraj}) : apiRequest(SOC.api + "/api/atlasy?k=" + kraj, {cache: "no-store"});
  request.then(async response => {
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.top)) throw Error("atlas");
    atlasRegion = {kraj, time: Date.now(), data};
    if (atlasScope === "region") $("atlasRankStatus").textContent = data.top.length ? "" : "V tvojom kraji ešte nikto nemá overený typ.";
    renderAtlasRank();
  }).catch(() => {
    if (atlasRankDialog.open && atlasScope === "region") {
      $("atlasRankStatus").textContent = "Poradie v kraji sa teraz nepodarilo načítať.";
      $("atlasRankRetry").hidden = false;
    }
  });
}

$("atlasScope").onclick = event => {
  const button = event.target.closest("button[data-scope]");
  if (!button || button.dataset.scope === atlasScope) return;
  atlasScope = button.dataset.scope;
  $("atlasRankRetry").hidden = true;
  $("atlasRankStatus").textContent = "";
  if (atlasScope === "region") refreshAtlasRegion();
  renderAtlasRank();
  haptic(6);
};

function openNationalAtlas(fromHangar = false) {
  if ($("cardM").classList.contains("on")) closeModal($("cardM"));
  if (!atlasRankDialog.open) { atlasFromHangar = fromHangar === true; atlasRankDialog.showModal(); }
  $("atlasRankRetry").hidden = true;
  $("atlasRankStatus").textContent = nationalAtlas ? "" : "Načítavam poradie…";
  renderAtlasRank();
  if (!navigator.onLine) {
    $("atlasRankStatus").textContent = "Na obnovenie poradia potrebuješ pripojenie.";
    return;
  }
  const owner = SOC.authVerified ? SOC.cid : "";
  if (atlasScope === "region") refreshAtlasRegion();
  else if (nationalAtlas?.owner !== owner || Date.now() - nationalAtlas.time >= 120000) refreshAtlasRank(true);
}

function renderAtlasOpportunity(plane) {
  const type = plane && planeType(plane);
  const eligible = type && !plane.ground && !plane.emg && !plane.santa && !S.manual &&
    waveEl(plane) && S.pos && krajOf(S.pos) !== "XX" && !skyStale();
  const hint = $("atlasOpportunity");
  hint.hidden = !eligible || !!COL.types[type]?.ver;
  hint.textContent = hint.hidden ? "" : "Možný nový typ do Atlasu · body po overení";
}

function renderAtlasCardResult(type = atlasCardType) {
  atlasCardType = type;
  const result = $("atlasCardResult");
  result.hidden = !atlasAward || atlasAward.type !== type;
  $("atlasCardText").textContent = result.hidden ? "" : atlasAward.text;
}

function clearAtlasAward() {
  atlasAward = null;
  $("atlasWaveResult").hidden = true;
  renderAtlasCardResult();
}

function showAtlasAward(result) {
  if (!result.ver || !Number.isInteger(result.atlasPoints) || result.atlasPoints <= 0) return;
  const points = result.atlasPoints;
  const previous = nationalAtlas?.owner === SOC.cid ? nationalAtlas.data.me : null;
  const prefix = "+" + atlasPoints(points) + " do Atlasu";
  const award = {type: normalizeType(result.type), text: prefix};
  atlasAward = award;
  $("atlasWaveText").textContent = prefix;
  $("atlasWaveResult").hidden = false;
  renderAtlasCardResult();
  refreshAtlasRank(true).then(board => {
    const mine = board?.me;
    if (atlasAward !== award || !mine) return;
    const moved = previous && previous.sc + points === mine.sc && previous.rank > mine.rank;
    award.text = prefix + " · " + (moved ? nf(previous.rank) + ". → " : "") + atlasRankLabel(mine);
    $("atlasWaveText").textContent = award.text;
    renderAtlasCardResult();
  });
}

$("goAtlas").onclick = () => { useMark("atlas_open"); openNationalAtlas(true); };
for (const id of ["atlasWaveResult", "atlasCardResult"]) $(id).onclick = openNationalAtlas;
$("atlasRankRetry").onclick = () => {
  $("atlasRankRetry").hidden = true;
  $("atlasRankStatus").textContent = "Načítavam poradie…";
  $("atlasRankStatus").focus({preventScroll:true});
  if(atlasScope === "region") refreshAtlasRegion();
  else refreshAtlasRank(true);
};
$("atlasRankClose").onclick = () => atlasRankDialog.close();
atlasRankDialog.addEventListener("keydown", event => { if (event.key === "Escape") event.stopPropagation(); });
// Prvý radar nečaká na národné poradie; prednačítaj až v Hangári.
HOOKS.view.push(view => { if (view === "col") refreshAtlasRank(); });
