'use strict';
/* ============ Speicher ============ */
const SPEICHER = 'gesundheit';
const NAMEN = { steffen: 'Steffen', elena: 'Elena' };
const ARTEN = { bodyweight: 'Bodyweight', studio: 'Studio' };
const leer = () => ({
  studio: false, workouts: [], ex: {}, stufen: {}, plaene: [], uebungen: [],
  aktiv: { bodyweight: 'std-bodyweight', studio: 'std-studio' }, koerper: [], wissen: [], gelesen: [], pauseFuer: null
});
let db = { v: 1, person: null, daten: { steffen: leer(), elena: leer() }, laufend: null };
try {
  const g = JSON.parse(localStorage.getItem(SPEICHER));
  if (g) db = { ...db, ...g, daten: { steffen: { ...leer(), ...g.daten.steffen }, elena: { ...leer(), ...g.daten.elena } } };
} catch (e) { /* kein lesbarer Stand: frisch beginnen */ }

function sichern() {
  try { localStorage.setItem(SPEICHER, JSON.stringify(db)); }
  catch (e) { toast('Speichern nicht möglich. Ist der Speicher voll?'); }
}
let P = db.person ? db.daten[db.person] : null;
let S = db.laufend;                        // laufendes Training
const seite = { tab: 'heute', stapel: [] }; // Navigation
const F = { ort: null, suche: '', monat: null, kurve: null }; // Filter & Auswahl

/* ============ Hilfen ============ */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zahl = x => String(rund(x)).replace('.', ',');
const lesen = s => { const n = parseFloat(String(s).replace(',', '.')); return isFinite(n) && n >= 0 ? rund(n) : null; };
const datum = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const datumKurz = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
const uhrzeit = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const kopie = x => JSON.parse(JSON.stringify(x));
const alleUebungen = () => [...UEBUNGEN, ...P.uebungen];
const ueb = name => alleUebungen().find(u => u.name === name);
const stand = name => P.ex[name] || {};
const leiterVon = name => LEITERN.find(l => l.variante === name)?.leiter || null;
const leiterZu = name => leiterVon(name) || leiterVon(name + ' mit Zusatzgewicht');
const mitKg = (name, kg) => kg > 0 ? `${name} mit ${zahl(kg)} kg` : name;
const pauseText = p => p ? `${zahl(p)} Min.` : '–';
const mehrzahl = (n, e, m) => `${n} ${n === 1 ? e : m}`;

const svg = (d, k = '') => `<svg class="i ${k}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  heute: svg('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'),
  plaene: svg('<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'),
  wissen: svg('<path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>'),
  ich: svg('<circle cx="12" cy="8" r="4.5"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>'),
  zurueck: svg('<path d="M15 4l-8 8 8 8"/>'), weiter: svg('<path d="M9 5l7 7-7 7"/>', 'pfeil'),
  hoch: svg('<path d="M12 20V5M5 12l7-7 7 7"/>'), runter: svg('<path d="M12 4v15M5 12l7 7 7-7"/>'),
  weg: svg('<path d="M5 5l14 14M19 5L5 19"/>'), plus: svg('<path d="M12 4v16M4 12h16"/>'), haken: svg('<path d="M4 13l5 5L20 6"/>'),
  schloss: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  brief: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>')
};
const hantel = '<svg class="hantel" viewBox="0 0 200 200" aria-hidden="true"><g transform="rotate(-45 100 100)"><path d="M75 90H125M75 110H125"/><rect x="51" y="48" width="24" height="104" rx="12"/><rect x="27" y="60" width="24" height="80" rx="12"/><rect x="125" y="48" width="24" height="104" rx="12"/><rect x="149" y="60" width="24" height="80" rx="12"/><path d="M27 86a14 14 0 0 0 0 28M173 86a14 14 0 0 1 0 28"/></g></svg>';

let toastUhr;
function toast(t) {
  const e = $('#toast'); e.textContent = t; e.className = 'an';
  clearTimeout(toastUhr); toastUhr = setTimeout(() => { e.className = ''; }, 3200);
}
let dialogJa = null;
function frage(text, ja, nein, cb, jaZuerst) {
  const knoepfe = [['dialogNein', nein], ['dialogJa', ja]];
  if (jaZuerst) knoepfe.reverse();
  dialogJa = cb;
  $('#dialog').innerHTML = `<div class="box" role="alertdialog" aria-modal="true" aria-labelledby="dt"><p id="dt">${esc(text)}</p>
    ${knoepfe.map(([a, t], k) => `<button class="knopf ${k ? 'zwei' : ''}" data-a="${a}">${esc(t)}</button>`).join('')}</div>`;
  $('#dialog').hidden = false;
  $('#dialog button').focus();
}

/* ============ Pläne ============ */
const plaene = () => [...PLAENE[db.person], ...P.plaene];
const planHolen = id => plaene().find(p => p.id === id);
const istStd = p => p.id.startsWith('std-');
const aktiverPlan = art => planHolen(P.aktiv[art]) || planHolen('std-' + art);
/* aktuelle Stufe einer Übung im Plan (Original-Pläne bleiben unverändert, nur die Stufe wird gemerkt) */
const uebImPlan = (plan, it) => istStd(plan) ? P.stufen[it.uebung] || it.uebung : it.uebung;

function stufeWechseln(alt, neu) {
  for (const p of plaene()) for (const e of p.einheiten) {
    const jetzt = e.items.map(it => it.wahl ? null : uebImPlan(p, it));
    if (jetzt.includes(neu)) continue;
    e.items.forEach((it, k) => {
      if (jetzt[k] !== alt) return;
      if (istStd(p)) P.stufen[it.uebung] = neu; else it.uebung = neu;
    });
  }
  P.ex[neu] = {};                          // neue Stufe = neuer Kennenlern-Test
}

/* Stufe selbst festlegen: gilt für alle Pläne der Person */
const MIT = ' mit Zusatzgewicht';
function meineStufe(leiter) {
  for (const p of [aktiverPlan('bodyweight'), aktiverPlan('studio'), planHolen('std-bodyweight')]) for (const e of p.einheiten) for (const it of e.items) {
    const n = it.wahl ? null : uebImPlan(p, it);
    if (n && leiterZu(n) === leiter) return stand(n).zusatz > 0 ? n + MIT : n;
  }
  return null;
}
function stufeFestlegen(variante) {
  const leiter = leiterVon(variante), zusatz = variante.endsWith(MIT), name = variante.replace(MIT, ''), alt = stand(name);
  for (const p of plaene()) for (const e of p.einheiten) {
    const passend = e.items.filter(it => !it.wahl && leiterZu(uebImPlan(p, it)) === leiter);
    if (!passend.length || passend.some(it => uebImPlan(p, it) === name)) continue;
    if (istStd(p)) P.stufen[passend[0].uebung] = name; else passend[0].uebung = name;
  }
  P.ex[name] = {};                         // neuer Kennenlern-Test
  if (zusatz) {                            // mit Hanteln: kleinste Stufe, 10 Wdh. bzw. 70 % der bisherigen Zeit
    P.ex[name].zusatz = HANTELN[0];
    if (ueb(name).typ !== 'halten') P.ex[name].ziel = 10;
    else if (alt.ziel != null) P.ex[name].ziel = Math.max(1, Math.round(alt.ziel * 0.7));
  }
}

function naechsteEinheit(plan) {
  const n = plan.einheiten.length;
  if (n < 2) return 0;
  const eigene = P.workouts.filter(w => w.planId === plan.id);
  if (plan.rhythmus === 'woche') {         // Elena: erst A, danach B, jede Woche von vorn
    const ab = wochenStart(Date.now()).getTime();
    const da = new Set(eigene.filter(w => w.t >= ab).map(w => w.ei));
    for (let k = 0; k < n; k++) if (!da.has(k)) return k;
    return n - 1;
  }
  return eigene.length ? (eigene[eigene.length - 1].ei + 1) % n : 0;
}

/* Hinweise, die nur die andere Person betreffen, ausblenden */
function hinweisFuer(text) {
  if (!text) return '';
  const andere = NAMEN[db.person === 'steffen' ? 'elena' : 'steffen'] + ':', ich = NAMEN[db.person] + ':';
  return text.replace(/\.\s+/g, '.\n').split('\n').filter(s => !s.startsWith(andere))
    .map(s => s.startsWith(ich) ? s.slice(ich.length).trim().replace(/^./, c => c.toUpperCase()) : s).join(' ');
}
const mitAufwaermen = (art, it, u) => !!(it.aw && art === 'studio' && it.saetze > 1 && u && TYPEN[u.typ].kg);

/* 14 Tage Pause: einmalig alle Ziele senken. true = gerade Wiedereinstieg */
function wiedereinstieg() {
  const l = P.workouts[P.workouts.length - 1];
  if (!l || tageZwischen(l.t, Date.now()) < 14) return false;
  if (P.pauseFuer !== l.t) {
    for (const n in P.ex) P.ex[n] = nachPause(P.ex[n]);
    P.pauseFuer = l.t; sichern();
  }
  return true;
}
const WIEDER_DA = '<div class="hinweis">Schön, dass du wieder da bist! Wir starten etwas leichter.</div>';

/* ============ Grundgerüst ============ */
const TABS = [['heute', 'Heute'], ['plaene', 'Pläne'], ['wissen', 'Wissen'], ['ich', 'Ich']];
function zeigen(nachOben = true) {
  const app = $('#app'), nav = $('#nav');
  document.body.dataset.person = db.person || '';
  let html, vollbild = true;
  const oben = seite.stapel[seite.stapel.length - 1];
  if (!db.person) html = sWerBistDu();
  else if (S) html = sTraining();
  else if (oben) { html = SEITEN[oben.s](oben); vollbild = !!oben.voll; }
  else { html = TABSEITEN[seite.tab](); vollbild = false; }
  app.innerHTML = html;
  app.className = (vollbild ? 'voll' : '') + (S && !oben ? ' training' : '');
  nav.hidden = vollbild;
  if (!vollbild) nav.innerHTML = TABS.map(([id, n]) =>
    `<button data-a="tab" data-v="${id}" ${id === seite.tab ? 'aria-current="page"' : ''}>${ICON[id]}<span>${n}</span></button>`).join('');
  if (nachOben) scrollTo(0, 0);
  ticken();
}
const oeffnen = o => { seite.stapel.push(o); zeigen(); };
const zurueck = () => { seite.stapel.pop(); zeigen(); };
const kopf = titel => `<header class="kopf"><button class="rund" data-a="zurueck" aria-label="Zurück">${ICON.zurueck}</button><h1>${esc(titel)}</h1></header>`;
const zeile = (a, v, titel, unter = '', rechts = ICON.weiter) =>
  `<button class="zeile" data-a="${a}" data-v="${esc(v)}"><span><b>${titel}</b>${unter ? `<small>${unter}</small>` : ''}</span>${rechts}</button>`;

function sWerBistDu() {
  return `<div class="mitte start">${hantel}<h1>Wer bist du?</h1>
    <button class="gross steffen" data-a="person" data-v="steffen">Steffen</button>
    <button class="gross elena" data-a="person" data-v="elena">Elena</button></div>`;
}

/* ============ Heute ============ */
function sHeute() {
  const da = wiedereinstieg(), h = new Date().getHours();
  const gruss = h >= 4 && h < 11 ? 'Guten Morgen' : h >= 11 && h < 18 ? 'Guten Tag' : 'Guten Abend';
  const w = woche(P.workouts, WOCHENZIEL[db.person], Date.now());
  const knopf = art => {
    const plan = aktiverPlan(art), e = plan.einheiten[naechsteEinheit(plan)];
    const unter = plan.einheiten.length > 1 ? e.name : mehrzahl(e.items.length, 'Übung', 'Übungen');
    return `<button class="gross lime" data-a="start" data-v="${art}">${ARTEN[art]}<small>${esc(unter)}</small></button>`;
  };
  return `<h1 class="gruss">${gruss}, <span class="person">${NAMEN[db.person]}!</span></h1>
    ${da ? WIEDER_DA : ''}
    ${knopf('bodyweight')}${P.studio ? knopf('studio') : ''}
    <section class="karte"><h2>Diese Woche: ${w.gemacht} von ${w.ziel} ${w.ziel === 1 ? 'Training' : 'Trainings'}</h2>
      <div class="balken" role="img" aria-label="${w.gemacht} von ${w.ziel} geschafft">${Array.from({ length: w.ziel }, (_, k) => `<i class="${k < w.gemacht ? 'an' : ''}"></i>`).join('')}</div>
      ${w.extra ? `<p class="extra">+ ${w.extra} Extra</p>` : ''}
    </section>
    ${w.genug ? '<div class="hinweis">Genug für diese Woche, Erholung zählt auch.</div>' : ''}`;
}

/* ============ Trainingsmodus ============ */
function trainingStarten(planId, ei) {
  const plan = planHolen(planId), e = plan.einheiten[ei], da = wiedereinstieg();
  S = {
    planId, ei, art: plan.art, titel: plan.einheiten.length > 1 ? e.name : plan.name, start: Date.now(), akt: Date.now(), da,
    items: e.items.map(it => ({ uebung: it.wahl ? null : uebImPlan(plan, it), wahl: it.wahl || null, saetze: it.saetze, pause: it.pause, aw: it.aw, hinweis: it.hinweis, tmp: false })),
    i: 0, satz: 0, saetze: [], fertig: [], stufen: [], phase: 'satz', pauseMin: null, pauseAb: 0, uhr: 0, eingabe: {}
  };
  seite.stapel = [];
  satzVorbereiten(); trainingSichern(); zeigen();
}
function trainingSichern() { if (S) S.akt = Date.now(); db.laufend = S; sichern(); }

function lage() {
  const it = S.items[S.i], u = ueb(it.uebung), t = TYPEN[u.typ], st = it.neuTest ? {} : stand(u.name);
  const test = !!t.koerper && st.ziel == null, aw = mitAufwaermen(S.art, it, u);
  return { it, u, t, st, test, aw, istAw: aw && S.satz === 0, einzeln: test || u.typ === 'cardio' };
}
function satzVorbereiten() {
  const it = S.items[S.i];
  S.uhr = 0;
  if (!it.uebung) { S.phase = 'wahl'; return; }
  S.phase = 'satz';
  const { u, t, st, test } = lage(), vor = S.saetze.filter(s => !s.aw).pop(), e = {};
  if (t.kg) {
    e.kg = vor ? vor.kg : st.gewicht ?? (u.zusatzgewicht && u.typ !== 'frei' ? 0 : null);
    e.w = zielFuer(u, st, e.kg ?? 0);
  } else if (u.typ === 'cardio') e.w = st.ziel ?? 20;
  else {
    e.w = test ? { wdh: 10, klimmzug_kombi: 5, halten: 0 }[u.typ] : st.ziel;
    if (u.typ === 'klimmzug_kombi') e.s = vor ? vor.s : st.sek ?? 10;
    if (u.zusatzgewicht && !test) e.kg = it.zusatz ?? (vor ? vor.kg : st.zusatz || 0);
  }
  S.eingabe = e;
}

function zielText({ u, t, st, test }) {
  const e = S.eingabe;
  if (t.kg) { const z = zielFuer(u, st, e.kg ?? 0); return e.kg ? `${z} × ${zahl(e.kg)} kg` : `${z} Wiederholungen`; }
  if (u.typ === 'cardio') return `${st.ziel ?? 20} Min.`;
  if (test) return u.typ === 'halten' ? 'so lange wie möglich' : 'so viele wie sauber möglich';
  const z = u.typ === 'halten' ? `${st.ziel} Sek.` : u.typ === 'klimmzug_kombi' ? mehrzahl(st.ziel, 'Klimmzug', 'Klimmzüge') + ' + Halten' : mehrzahl(st.ziel, 'Wiederholung', 'Wiederholungen');
  return e.kg ? `${z} mit ${zahl(e.kg)} kg` : z;
}

const feld = (k, name, wert) => `<div class="zaehler">
  <button data-a="minus" data-v="${k}" aria-label="${name} weniger">−</button>
  <div class="wertfeld"><label for="f-${k}">${name}</label><input id="f-${k}" data-f="${k}" inputmode="${k === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" value="${wert == null ? '' : zahl(wert)}" placeholder="?"></div>
  <button data-a="plus" data-v="${k}" aria-label="${name} mehr">+</button></div>`;

function felder({ u, t, test }) {
  const e = S.eingabe;
  if (t.kg) return feld('kg', u.zusatzgewicht && u.typ !== 'frei' ? 'Zusatzgewicht (kg)' : richtung(u) < 0 ? 'Gegengewicht (kg)' : 'Gewicht (kg)', e.kg) + feld('w', 'Wiederholungen', e.w);
  if (u.typ === 'cardio') return feld('w', 'Minuten', e.w);
  let h = '';
  if (u.typ === 'halten') h += `<button class="stoppuhr ${S.uhr ? 'an' : ''}" data-a="stoppuhr"><span id="uhr">${S.uhr ? uhrzeit(Date.now() - S.uhr) : '0:00'}</span><b>${S.uhr ? 'Stopp' : 'Start'}</b></button>`;
  h += feld('w', u.typ === 'halten' ? 'Sekunden' : u.typ === 'klimmzug_kombi' ? 'Klimmzüge' : 'Wiederholungen', e.w);
  if (u.typ === 'klimmzug_kombi') h += feld('s', 'Sekunden gehalten', e.s);
  if (u.zusatzgewicht && !test) h += feld('kg', 'Zusatzgewicht (kg)', e.kg);
  return h;
}

function sTraining() {
  const n = S.items.length, it = S.items[S.i];
  const oben = `<header class="tkopf"><button class="rund" data-a="abbrechen" aria-label="Training abbrechen">${ICON.weg}</button>
    <div><span>Übung ${S.i + 1} von ${n}</span><div class="balken duenn">${S.items.map((_, k) => `<i class="${k < S.i ? 'an' : k === S.i ? 'jetzt' : ''}"></i>`).join('')}</div></div></header>`;
  const erste = S.da && S.i === 0 && S.satz === 0 && !S.fertig.length ? WIEDER_DA : '';

  if (S.phase === 'wahl') return oben + erste + `<h1>Was möchtest du heute machen?</h1>` +
    it.wahl.map(x => `<button class="gross lime" data-a="wahl" data-v="${esc(x)}">${esc(x)}</button>`).join('');

  if (S.phase === 'leichter') return oben + `<div class="mitte"><h1>Erst einmal ${esc(S.angebot)}?</h1>
    <p>Mit dieser Stufe fällt der Einstieg leichter, und du steigerst dich von dort aus.</p></div>
    <footer class="unten"><button class="knopf" data-a="leichterJa">Ja, leichtere Stufe</button><button class="knopf zwei" data-a="leichterNein">Nein, dabei bleiben</button></footer>`;

  const L = it.uebung ? lage() : null;
  if (S.phase === 'pause') {
    const was = !L ? 'Cardio nach Wahl' : esc(L.u.name);
    const wie = !L ? '' : L.test ? 'Kennenlern-Test' : L.einzeln ? `Ziel: ${zielText(L)}` : L.istAw ? 'Aufwärmen' : `Satz ${S.satz + 1} von ${it.saetze} · Ziel: ${zielText(L)}`;
    return oben + `<div class="mitte"><p class="leise">${S.pauseMin ? `Pause ca. ${pauseText(S.pauseMin)}` : 'Pause'}</p>
      <div class="pausenuhr" id="pausenuhr">${uhrzeit(Date.now() - S.pauseAb)}</div>
      <div class="karte danach"><small>Danach</small><b>${was}</b><span>${wie}</span></div></div>
      <footer class="unten"><button class="knopf" data-a="weiter">Weiter</button></footer>`;
  }

  const { u, st, test, istAw, einzeln } = L;
  const planH = it.tmp ? '' : hinweisFuer(it.hinweis), bibH = hinweisFuer(u.hinweis);
  const hin = [...new Set([planH, bibH])].filter((x, k, a) => x && !a.some((y, j) => j !== k && y !== x && y.includes(x)));
  let mitte;
  if (istAw) {
    const kg = aufwaermGewicht(u, st);
    mitte = `<div class="ziel"><small>Aufwärmen</small><b>${kg == null || (kg === 0 && st.gewicht > 0) ? 'ca. 8 × mit leichtem Gewicht' : kg === 0 ? 'ca. 8 × ohne Gewicht' : `ca. 8 × ${zahl(kg)} kg`}</b><span>Nicht bis zum Versagen.</span></div>`;
  } else {
    mitte = `<div class="ziel"><small>${test ? 'Kennenlern-Test: ein einziger Satz' : 'Ziel'}</small><b id="zieltext">${zielText(L)}</b>${test ? '<span>Sauber heißt: aufhören, bevor die Technik schlechter wird.</span>' : ''}</div>${felder(L)}`;
  }
  return oben + erste + `<h1 class="uname">${esc(u.name)}</h1>
    ${einzeln ? '' : `<p class="satz">Satz ${S.satz + 1} von ${it.saetze}</p>`}
    ${u.anleitung ? `<p class="anleitung">${esc(u.anleitung)}</p>` : ''}
    ${hin.length ? `<p class="hinw">${hin.map(esc).join('<br>')}</p>` : ''}
    ${mitte}
    <footer class="unten neben"><button class="knopf zwei" data-a="alternative">Alternative</button><button class="knopf" data-a="weiter">Weiter</button></footer>`;
}

function uebungAblegen(voll) {             // gemachte Sätze der aktuellen Übung festhalten
  const { it, u, test } = lage();
  if (S.saetze.length) S.fertig.push({ name: u.name, typ: u.typ, test, neuTest: !!it.neuTest, tmp: it.tmp, tmpZ: it.zusatz != null, voll, saetze: S.saetze });
  S.saetze = [];
}
function satzFertig() {
  const { it, u, t, test, istAw, einzeln } = lage(), e = S.eingabe;
  if (istAw) { S.saetze.push({ w: 8, kg: aufwaermGewicht(u, stand(u.name)), aw: 1 }); return weiterGehen(false); }
  if (S.uhr) stoppuhr();
  if (e.w == null) return toast('Bitte erst eine Zahl eintragen.');
  if (t.kg && e.kg == null && e.w > 0) return toast('Bitte das Gewicht eintragen.');
  if (test && u.typ === 'halten' && !e.w) return toast('Bitte die Zeit stoppen oder eintragen.');
  const s = { w: e.w };
  if (e.kg != null) s.kg = e.kg;
  if (u.typ === 'klimmzug_kombi') s.s = e.s ?? 0;
  S.saetze.push(s);
  if (test && e.w < t.testMin && u.einfacher && !S.items.some(x => x.uebung === u.einfacher)) {
    S.angebot = u.einfacher; S.phase = 'leichter'; trainingSichern(); return zeigen();
  }
  weiterGehen(einzeln || S.satz + 1 >= it.saetze);
}
function weiterGehen(uebungFertig) {
  S.pauseMin = S.items[S.i].pause;
  if (uebungFertig) {
    uebungAblegen(true);
    if (S.i + 1 >= S.items.length) return trainingFertig();
    S.i++; S.satz = 0;
  } else S.satz++;
  satzVorbereiten();
  S.phase = 'pause'; S.pauseAb = Date.now();
  trainingSichern(); zeigen();
}
function alternative() {
  const { it, u, t, st, test } = lage();
  S.uhr = 0;
  const kg = t.koerper && !test ? it.zusatz ?? st.zusatz ?? 0 : 0;
  if (kg > 0) {                            // eine Hantelstufe leichter, nur für dieses Training
    it.zusatz = hantelRunter(kg);
    satzVorbereiten(); trainingSichern(); zeigen();
    return toast(it.zusatz ? `Heute mit ${zahl(it.zusatz)} kg` : 'Heute ohne Zusatzgewicht');
  }
  const neu = u.einfacher || u.alternative;
  if (!neu || !ueb(neu)) return toast(leiterVon(u.name) ? 'Das ist schon die leichteste Stufe.' : 'Für diese Übung ist keine Alternative hinterlegt.');
  uebungAblegen(false);
  Object.assign(it, { uebung: neu, tmp: true, neuTest: false });
  delete it.zusatz;
  satzVorbereiten(); trainingSichern(); zeigen();
  toast(`Heute: ${neu}`);
}
function stoppuhr() {
  if (S.uhr) { S.eingabe.w = Math.round((Date.now() - S.uhr) / 1000); S.uhr = 0; } else S.uhr = Date.now();
}

function trainingFertig() {
  const ende = Date.now(), zeilen = [], vorschlaege = [];
  for (const f of S.fertig) {
    const u = ueb(f.name), arbeit = f.saetze.filter(s => !s.aw);
    if (!f.voll || !arbeit.length) continue;
    if (f.neuTest) P.ex[f.name] = {};
    const r = f.tmpZ ? { st: stand(f.name), meldung: null } : auswerten(u, stand(f.name), arbeit, { leitern: LEITERN, zuhause: S.art === 'bodyweight' });
    if (f.typ === 'klimmzug_kombi') r.st = { ...r.st, sek: arbeit[arbeit.length - 1].s };
    P.ex[f.name] = r.st;
    const ersetzt = f.test && S.stufen.some(([alt]) => alt === f.name);
    if (ersetzt) f.ersetzt = 1;
    const soll = f.test ? S.items.find(x => x.uebung === f.name)?.saetze || 1 : arbeit.length;
    zeilen.push({ name: f.name, typ: f.typ, saetze: arbeit, text: ersetzt ? '' : ergebnisText(u, r, soll), neu: ['neu', 'gewicht', 'test'].includes(r.meldung) });
    const imPlan = r.vorschlag?.art === 'stufe' && S.items.some(x => x.uebung === r.vorschlag.nach);
    if (r.vorschlag && !f.tmp && !imPlan) vorschlaege.push(r.vorschlag);
  }
  for (const [alt, neu] of S.stufen) { const st = P.ex[neu]; stufeWechseln(alt, neu); if (st) P.ex[neu] = st; }
  const w = {
    t: S.start, dauer: Math.round((ende - S.start) / 1000), art: S.art, planId: S.planId, ei: S.ei, titel: S.titel,
    uebungen: S.fertig.map(({ name, typ, test, ersetzt, saetze }) => ({ name, typ, ...(test ? { test: 1 } : {}), ...(ersetzt ? { ersetzt } : {}), saetze }))
  };
  P.workouts.push(w);
  S = null; db.laufend = null; sichern();
  seite.tab = 'heute';
  seite.stapel = [{ s: 'ergebnis', voll: true, w, zeilen, vorschlaege }];
  zeigen();
}
function ergebnisText(u, r, saetze) {
  const st = r.st, t = TYPEN[u.typ], mal = saetze > 1 ? `${saetze} × ` : '';
  const ziel = () => t.kg ? `${mal}${st.ziel} Wdh. mit ${zahl(st.gewicht)} kg` : mitKg(`${mal}${st.ziel} ${t.einheit}`, st.zusatz);
  switch (r.meldung) {
    case 'test': return `Dein Startziel: ${ziel()}`;
    case 'neu': return `Neues Ziel beim nächsten Mal: ${ziel()}`;
    case 'gewicht': return `Nächstes Mal: ${r.delta > 0 ? '+' : '−'}${zahl(Math.abs(r.delta))} kg (${zahl(st.gewicht)} kg)`;
    case 'erreicht': return 'Ziel erreicht';
    case 'gleich': return 'Nächstes Mal gleiches Ziel';
  }
  return '';
}
const satzText = (typ, s) => TYPEN[typ].kg ? `${s.w} × ${zahl(s.kg || 0)} kg` : typ === 'klimmzug_kombi' ? `${s.w} + ${s.s} Sek.`
  : mitKg(typ === 'wdh' ? `${s.w}` : `${s.w} ${TYPEN[typ].einheit}`, s.kg);

function sErgebnis({ w, zeilen, vorschlaege }) {
  const wo = woche(P.workouts, WOCHENZIEL[db.person], Date.now());
  const saetze = w.uebungen.reduce((a, u) => a + u.saetze.length, 0);
  return `<h1>Training geschafft</h1>
    <div class="zahlen"><div><b>${Math.max(1, Math.round(w.dauer / 60))}</b><span>Min.</span></div><div><b>${zeilen.length}</b><span>${zeilen.length === 1 ? 'Übung' : 'Übungen'}</span></div><div><b>${saetze}</b><span>${saetze === 1 ? 'Satz' : 'Sätze'}</span></div></div>
    ${vorschlaege.map((v, k) => {
      const name = v.art === 'stufe' ? v.nach : `${v.name} mit Zusatzgewicht (${zahl(v.kg)} kg)`;
      return `<section class="karte vorschlag"><h2>${v.antwort === true ? `Nächstes Mal: ${esc(name)}` : v.antwort === false ? `Es bleibt bei: ${esc(v.name)}` : `Stark! Bereit für ${esc(name)}?`}</h2>
        ${v.antwort == null ? `<div class="paar"><button class="knopf" data-a="vorschlagJa" data-v="${k}">Ja</button><button class="knopf zwei" data-a="vorschlagNein" data-v="${k}">Nein</button></div>` : ''}</section>`;
    }).join('')}
    <section class="karte liste">${zeilen.map(z => `<div class="erg"><b>${esc(z.name)}</b><span>${z.saetze.map(s => satzText(z.typ, s)).join(' · ')}</span>${z.text ? `<em class="${z.neu ? 'neu' : ''}">${z.text}</em>` : ''}</div>`).join('')}</section>
    ${wo.genug ? '<div class="hinweis">Genug für diese Woche, Erholung zählt auch.</div>' : ''}
    <footer class="unten"><button class="knopf" data-a="ergebnisZu">Fertig</button></footer>`;
}
function vorschlagAnnehmen(v) {
  if (v.art === 'stufe') stufeWechseln(v.name, v.nach);
  else P.ex[v.name] = { ...stand(v.name), zusatz: v.kg, ziel: v.ziel, treffer: 0, daneben: 0, oben: 0 };
}

/* ============ Nachrichten von Jonah ============ */
const nachricht = m => esc(m.text.replaceAll('{Name}', NAMEN[db.person]));
function offeneNachricht() { return MEILENSTEINE.find(m => m.nr > 0 && P.workouts.length >= m.ab && !P.gelesen.includes(m.nr)); }
function sNachricht({ nr }) {
  const m = MEILENSTEINE.find(x => x.nr === nr);
  return `<div class="mitte brief">${ICON.brief}${nr ? '<p class="leise">Nachricht von Jonah</p>' : ''}<blockquote>${nachricht(m).replace(' Jonah', '<br>Jonah').replace('Frohe Weihnachten!', '<br>Frohe Weihnachten!')}</blockquote></div>
    <footer class="unten"><button class="knopf" data-a="nachrichtZu" data-v="${nr}">${nr ? 'Weiter' : 'Los geht’s'}</button></footer>`;
}
function nachrichtPruefen() {
  const m = offeneNachricht();
  if (m && !S && !seite.stapel.length) seite.stapel = [{ s: 'nachricht', voll: true, nr: m.nr }];
}

/* ============ Pläne ============ */
const itemName = (plan, it) => it.wahl ? it.wahl.slice(0, -1).join(', ') + ' oder ' + it.wahl[it.wahl.length - 1] : uebImPlan(plan, it);
function sPlaene() {
  const block = art => `<h2 class="abschnitt">${ARTEN[art]}</h2><div class="karte liste">${plaene().filter(p => p.art === art).map(p =>
    zeile('plan', p.id, esc(p.name), istStd(p) ? 'Original-Plan' : 'Eigener Plan', (aktiverPlan(art).id === p.id ? '<span class="marke">Aktiv</span>' : '') + ICON.weiter)).join('')}</div>`;
  return `<h1>Pläne</h1>${block('bodyweight')}${block('studio')}
    <button class="knopf zwei" data-a="planNeu">Eigenen Plan erstellen</button>
    <h2 class="abschnitt">Übungen</h2><div class="karte liste">${zeile('bibliothek', '', 'Übungsbibliothek', mehrzahl(alleUebungen().length, 'Übung', 'Übungen'))}</div>`;
}
function sPlan({ id }) {
  const p = planHolen(id), aktiv = aktiverPlan(p.art).id === id;
  return kopf(p.name) + (aktiv ? '<p class="leise">Dieser Plan ist aktiv und startet über „Heute“.</p>' : `<button class="knopf zwei" data-a="planAktiv" data-v="${id}">Als aktiven Plan verwenden</button>`) +
    p.einheiten.map((e, ei) => `<h2 class="abschnitt">${esc(e.name)}</h2><div class="karte liste">${e.items.map(it => {
      const u = it.wahl ? null : ueb(uebImPlan(p, it)), h = it.wahl ? 'Eine Übung nach Wahl' : hinweisFuer(it.hinweis);
      const info = it.wahl ? '' : [mehrzahl(it.saetze, 'Satz', 'Sätze'), it.pause ? `Pause ${pauseText(it.pause)}` : '', mitAufwaermen(p.art, it, u) ? '1. Satz Aufwärmen' : ''].filter(Boolean).join(' · ');
      const unter = [info, h && `<i>${esc(h)}</i>`].filter(Boolean).join('<br>');
      return u ? zeile('uebung', u.name, esc(mitKg(u.name, stand(u.name).zusatz)), unter) : `<div class="zeile"><span><b>${esc(itemName(p, it))}</b><small>${unter}</small></span></div>`;
    }).join('')}</div><button class="knopf" data-a="startEinheit" data-v="${id}|${ei}">Training starten</button>`).join('') +
    (istStd(p) ? '' : `<div class="paar"><button class="knopf zwei" data-a="planBearbeiten" data-v="${id}">Bearbeiten</button><button class="knopf zwei" data-a="planLoeschen" data-v="${id}">Löschen</button></div>`);
}
function sVorlage() {
  return kopf('Eigener Plan') + `<p>Womit möchtest du anfangen? Die Vorlage wird kopiert, das Original bleibt erhalten.</p>
    <div class="karte liste">${plaene().map(p => zeile('vorlage', p.id, `${esc(p.name)}`, `${ARTEN[p.art]} · ${p.einheiten.map(e => esc(e.name)).join(', ')}`)).join('')}${zeile('vorlage', '', 'Ohne Vorlage', 'Leerer Plan')}</div>`;
}
let E = null;                              // Plan im Editor
function editorStarten(id) {
  const p = id && planHolen(id);
  E = p ? {
    id: 'eigen-' + Date.now(), name: 'Mein ' + p.name.replace(/^Mein /, ''), art: p.art, rhythmus: p.rhythmus,
    einheiten: p.einheiten.map(e => ({ name: e.name, items: e.items.map(it => ({ ...kopie(it), ...(it.wahl ? {} : { uebung: uebImPlan(p, it) }) })) }))
  } : { id: 'eigen-' + Date.now(), name: 'Mein Plan', art: 'bodyweight', rhythmus: 'wechsel', einheiten: [{ name: 'Übungen', items: [] }] };
}
function sEditor() {
  const mini = (a, v, name, wert) => `<div class="mini"><span>${name}</span><button data-a="${a}" data-v="${v}|-1" aria-label="${name} weniger">−</button><b>${wert}</b><button data-a="${a}" data-v="${v}|1" aria-label="${name} mehr">+</button></div>`;
  return kopf('Plan bearbeiten') + `<label class="block">Name<input id="planname" maxlength="40" value="${esc(E.name)}"></label>
    <div class="wahl" role="group" aria-label="Art">${Object.keys(ARTEN).map(a => `<button data-a="planArt" data-v="${a}" aria-pressed="${E.art === a}">${ARTEN[a]}</button>`).join('')}</div>
    ${E.einheiten.map((e, ei) => `<h2 class="abschnitt">${esc(e.name)}</h2>${e.items.map((it, k) => {
      const v = `${ei}|${k}`, u = it.wahl ? null : ueb(it.uebung);
      return `<div class="karte eintrag"><b>${esc(itemName(E, it))}</b>
        <div class="griffe"><button class="rund" data-a="itemHoch" data-v="${v}" aria-label="Nach oben" ${k ? '' : 'disabled'}>${ICON.hoch}</button><button class="rund" data-a="itemRunter" data-v="${v}" aria-label="Nach unten" ${k < e.items.length - 1 ? '' : 'disabled'}>${ICON.runter}</button><button class="rund" data-a="itemWeg" data-v="${v}" aria-label="Entfernen">${ICON.weg}</button></div>
        ${u && u.typ !== 'cardio' ? mini('itemSaetze', v, 'Sätze', it.saetze) : ''}${mini('itemPause', v, 'Pause', it.pause ? pauseText(it.pause) : 'keine')}
        ${u && TYPEN[u.typ].kg && E.art === 'studio' ? `<button class="schalter" role="switch" aria-checked="${!!it.aw}" data-a="itemAw" data-v="${v}"><span>1. Satz Aufwärmen</span><i></i></button>` : ''}</div>`;
    }).join('')}<button class="knopf zwei" data-a="itemNeu" data-v="${ei}">${ICON.plus} Übung hinzufügen</button>`).join('')}
    <footer class="unten"><button class="knopf" data-a="planSpeichern">Plan speichern</button></footer>`;
}

/* ============ Übungsbibliothek ============ */
const TEILE = ['Brust', 'Rücken', 'Beine & Po', 'Schultern', 'Arme', 'Bauch & Rumpf', 'Cardio'];
function bibListe() {
  const o = seite.stapel[seite.stapel.length - 1], wohin = o.ei, q = F.suche.trim().toLowerCase();
  const drin = wohin == null ? [] : E.einheiten[wohin].items.map(i => i.uebung);
  const l = alleUebungen().filter(u => (!F.ort || u.ort.includes(F.ort)) && (!q || u.name.toLowerCase().includes(q) || u.koerperteil.toLowerCase().includes(q)));
  return TEILE.map(t => {
    const x = l.filter(u => u.koerperteil === t);
    return x.length ? `<h2 class="abschnitt">${esc(t)}</h2><div class="karte liste">${x.map(u => wohin == null
      ? zeile('uebung', u.name, esc(u.name), esc(u.ort))
      : zeile('itemWahl', u.name, esc(u.name), esc(u.ort), drin.includes(u.name) ? `<span class="marke">${ICON.haken}</span>` : ICON.plus)).join('')}</div>` : '';
  }).join('') || '<p class="leise">Keine Übung gefunden.</p>';
}
function sBibliothek({ ei }) {
  return kopf(ei == null ? 'Übungen' : 'Übung hinzufügen') + `<input id="suche" type="search" placeholder="Suchen" aria-label="Übung suchen" value="${esc(F.suche)}">
    <div class="wahl" role="group" aria-label="Filter">${['Zuhause', 'Studio'].map(o => `<button data-a="ort" data-v="${o}" aria-pressed="${F.ort === o}">${o}</button>`).join('')}</div>
    <button class="knopf zwei" data-a="eigeneUebung">${ICON.plus} Eigene Übung hinzufügen</button>
    <div id="bibliste">${bibListe()}</div>
    ${ei == null ? '' : '<footer class="unten"><button class="knopf" data-a="zurueck">Fertig</button></footer>'}`;
}
function sUebung({ name }) {
  const u = ueb(name), l = leiterZu(name), meine = l && meineStufe(l);
  const link = (n, t) => ueb(n) ? zeile('uebung', n, esc(n), t) : '';
  return kopf(u.name) + `<p class="leise">${esc(u.koerperteil)} · ${esc(u.ort)}<br>${TYPEN[u.typ].name}${u.zusatzgewicht ? ' · Zusatzgewicht möglich' : ''}</p>
    ${u.anleitung ? `<section class="karte"><p>${esc(u.anleitung)}</p></section>` : ''}
    ${u.hinweis ? `<p class="hinw">${esc(u.hinweis)}</p>` : ''}
    ${u.alternative ? `<div class="karte liste">${link(u.alternative, 'Alternative')}</div>` : ''}
    ${l ? `<h2 class="abschnitt">Stufen</h2><ol class="karte leiter">${LEITERN.filter(x => x.leiter === l).map(x =>
      `<li class="${x.variante === meine ? 'hier' : ''}"><div><b>${esc(x.variante)}</b><small>${x.wechsel_bei ? `Nächste Stufe bei ${esc(x.wechsel_bei.replace(' + Hantelstufe', ' (nächste Hantelstufe)'))}` : 'Höchste Stufe'}</small></div>${x.variante === meine ? '<span class="marke">Meine Stufe</span>' : `<button data-a="stufeWaehlen" data-v="${esc(x.variante)}" aria-label="${esc(x.variante)} als meine Stufe wählen">Wählen</button>`}</li>`).join('')}</ol>`
      : u.einfacher || u.schwerer ? `<div class="karte liste">${u.einfacher ? link(u.einfacher, 'Leichtere Stufe') : ''}${u.schwerer ? link(u.schwerer, 'Schwerere Stufe') : ''}</div>` : ''}`;
}
const TYPWAHL = { wdh: 'Wiederholungen', halten: 'Halten (Sekunden)', klimmzug_kombi: 'Klimmzüge + Halten', geraet_gross: 'Gerät, große Übung', geraet_klein: 'Gerät, kleine Übung', frei: 'Freie Gewichte', cardio: 'Ausdauer (Minuten)' };
function sEigene(o) {
  const gruppe = (k, titel, werte) => `<h2 class="abschnitt">${titel}</h2><div class="chips" role="group" aria-label="${titel}">${werte.map(([v, n]) => `<button data-a="eigen" data-v="${k}|${esc(v)}" aria-pressed="${o[k] === v}">${esc(n)}</button>`).join('')}</div>`;
  return kopf('Eigene Übung') + `<label class="block">Name<input id="eigenname" maxlength="60" value="${esc(o.name)}"></label>
    ${gruppe('typ', 'Typ', Object.entries(TYPWAHL))}${gruppe('teil', 'Körperteil', TEILE.map(t => [t, t]))}${gruppe('ort', 'Wo?', [['Zuhause', 'Zuhause'], ['Studio', 'Studio'], ['Zuhause & Studio', 'Beides']])}
    <footer class="unten"><button class="knopf" data-a="eigeneSpeichern">Speichern</button></footer>`;
}

/* ============ Wissen ============ */
const sWissenListe = () => `<h1>Wissen</h1>
  <button class="knopf zwei" data-a="erkenntnisNeu">${ICON.plus} Eigene Erkenntnis hinzufügen</button>
  ${P.wissen.length ? `<h2 class="abschnitt">Meine Erkenntnisse</h2><div class="karte liste">${P.wissen.map(k => zeile('wissen', k.nr, esc(k.titel))).join('')}</div><h2 class="abschnitt">Ernährung</h2>` : ''}
  <div class="karte liste">${WISSEN.map(k => zeile('wissen', k.nr, esc(k.titel))).join('')}</div>`;
const karte = nr => [...P.wissen, ...WISSEN].find(x => String(x.nr) === String(nr));
function sWissen({ nr }) {
  const k = karte(nr);
  return kopf(k.titel) + (k.text ? `<p class="lesen">${esc(k.text)}</p>` : '') + (k.tipp ? `<section class="tipp"><h2>Tipp</h2><p>${esc(k.tipp)}</p></section>` : '') +
    (P.wissen.includes(k) ? `<div class="paar"><button class="knopf zwei" data-a="erkenntnisBearbeiten" data-v="${k.nr}">Bearbeiten</button><button class="knopf zwei" data-a="erkenntnisLoeschen" data-v="${k.nr}">Löschen</button></div>` : '');
}
const sErkenntnis = o => kopf('Eigene Erkenntnis') + `<label class="block">Titel<input data-o="titel" maxlength="80" value="${esc(o.titel)}"></label>
  <label class="block">Text<textarea data-o="text" rows="7">${esc(o.text)}</textarea></label>
  <label class="block">Tipp (freiwillig)<textarea data-o="tipp" rows="3">${esc(o.tipp)}</textarea></label>
  <footer class="unten"><button class="knopf" data-a="erkenntnisSpeichern">Speichern</button></footer>`;

/* ============ Ich ============ */
function sIch() {
  const n = P.workouts.length, min = Math.round(P.workouts.reduce((a, w) => a + w.dauer, 0) / 60);
  const next = MEILENSTEINE.find(m => m.ab > n), vor = next ? MEILENSTEINE[next.nr - 1].ab : 0;
  return `<h1 class="ichkopf"><span class="avatar">${NAMEN[db.person][0]}</span>${NAMEN[db.person]}</h1>
    ${next ? `<section class="karte"><h2>Nächste Nachricht von Jonah</h2><div class="fuell"><i style="width:${(n - vor) / (next.ab - vor) * 100}%"></i></div><p class="leise">Noch ${mehrzahl(next.ab - n, 'Training', 'Trainings')}</p></section>` : ''}
    <h2 class="abschnitt">Kalender</h2>${kalender()}
    <h2 class="abschnitt">Fortschritt</h2>
    <div class="zahlen"><div><b>${n}</b><span>${n === 1 ? 'Training' : 'Trainings'}</span></div><div><b>${min}</b><span>Minuten</span></div></div>
    ${fortschritt()}
    <h2 class="abschnitt">Körperwerte</h2>${koerper()}
    <h2 class="abschnitt">Nachrichten</h2><div class="karte liste">${MEILENSTEINE.map(m => n >= m.ab
      ? zeile('nachricht', m.nr, m.nr ? mehrzahl(m.ab, 'Training', 'Trainings') : 'Willkommensgruß', m.nr ? 'Nachricht von Jonah' : '')
      : `<div class="zeile zu"><span><b>${mehrzahl(m.ab, 'Training', 'Trainings')}</b><small>Noch ${mehrzahl(m.ab - n, 'Training', 'Trainings')}</small></span>${ICON.schloss}</div>`).join('')}</div>
    <h2 class="abschnitt">Einstellungen</h2>
    <div class="karte"><button class="schalter" role="switch" aria-checked="${P.studio}" data-a="studio"><span>Ich trainiere im Studio</span><i></i></button></div>
    <button class="knopf zwei" data-a="personWechseln">Person wechseln</button>`;
}
function kalender() {
  const m = F.monat ? new Date(F.monat) : new Date(), j = m.getFullYear(), mo = m.getMonth(), jetzt = new Date();
  const tage = new Date(j, mo + 1, 0).getDate(), leerT = (new Date(j, mo, 1).getDay() + 6) % 7, da = {};
  for (const w of P.workouts) { const d = new Date(w.t); if (d.getFullYear() === j && d.getMonth() === mo) (da[d.getDate()] ??= new Set()).add(w.art); }
  const punkte = s => s ? [...s].sort().map(a => `<i class="${a}"></i>`).join('') : '';
  const aktuell = j === jetzt.getFullYear() && mo === jetzt.getMonth();
  return `<section class="karte kal"><div class="kalkopf"><button class="rund" data-a="monat" data-v="-1" aria-label="Voriger Monat">${ICON.zurueck}</button><b>${m.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</b><button class="rund" data-a="monat" data-v="1" aria-label="Nächster Monat" ${aktuell ? 'disabled' : ''}>${ICON.weiter}</button></div>
    <div class="gitter">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<span>${t}</span>`).join('')}${'<div></div>'.repeat(leerT)}${Array.from({ length: tage }, (_, k) =>
      `<div class="${da[k + 1] ? 'da' : ''} ${aktuell && k + 1 === jetzt.getDate() ? 'heute' : ''}" ${da[k + 1] ? `aria-label="${k + 1}.: ${[...da[k + 1]].map(a => ARTEN[a]).join(' und ')}"` : ''}>${k + 1}<em>${punkte(da[k + 1])}</em></div>`).join('')}</div>
    <p class="legende"><i class="bodyweight"></i>Bodyweight<i class="studio"></i>Studio</p></section>`;
}

/* Verlauf: Leitern werden zu einer Kurve zusammengefasst */
const verlaufKey = name => leiterZu(name) ? 'L:' + leiterZu(name) : name;
function verlauf(key) {
  const p = [];
  for (const w of P.workouts) for (const u of w.uebungen) {
    if (u.ersetzt || verlaufKey(u.name) !== key) continue;
    const a = u.saetze.filter(s => !s.aw && s.w > 0);
    if (!a.length) continue;
    const t = TYPEN[u.typ], beste = a.reduce((x, y) => y.w > x.w ? y : x), kg = Math.max(...a.map(s => s.kg || 0));
    p.push(t.kg ? { t: w.t, v: a[a.length - 1].kg || 0, e: 'kg', stufe: u.name, zusatz: `${beste.w} Wdh.` }
      : { t: w.t, v: beste.w, e: u.typ === 'klimmzug_kombi' ? 'Klimmzüge' : u.name === 'Klimmzüge' ? 'Klimmzüge' : t.einheit, stufe: mitKg(u.name, kg), test: u.test });
  }
  /* Der Kennenlern-Test ist ein Maximalsatz und kein normales Training: nur zeigen, solange es nichts anderes gibt */
  return p.filter(x => !x.test || !p.some(y => !y.test && y.stufe === x.stufe));
}
function fortschritt() {
  const keys = [...new Set(P.workouts.flatMap(w => w.uebungen.map(u => verlaufKey(u.name))))].filter(k => verlauf(k).length);
  if (!keys.length) return '<section class="karte"><p class="leise">Nach dem ersten Training siehst du hier deinen Fortschritt pro Übung.</p></section>';
  if (!keys.includes(F.kurve)) F.kurve = keys[0];
  const p = verlauf(F.kurve), a = p[0], b = p[p.length - 1], titel = F.kurve.replace(/^L:/, '');
  const seit = new Date(a.t).toLocaleDateString('de-DE', { month: 'long', ...(new Date(a.t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  const wert = x => `${zahl(x.v)} ${x.e}`;
  const satz = p.length < 2 ? `${titel}: ${wert(b)}` : a.stufe !== b.stufe ? `${titel}: von „${a.stufe}“ auf „${b.stufe}“ seit ${seit}`
    : a.v === b.v ? `${titel}: ${wert(b)} seit ${seit}` : `${titel}: von ${zahl(a.v)} auf ${wert(b)} seit ${seit}`;
  const stufen = [...new Set(p.map(x => x.stufe))];
  return `<section class="karte"><label class="block">Übung<select id="kurve">${keys.map(k => `<option value="${esc(k)}" ${k === F.kurve ? 'selected' : ''}>${esc(k.replace(/^L:/, ''))}</option>`).join('')}</select></label>
    <h3>${esc(satz)}</h3>${[...new Set(p.map(x => x.e))].map(e => kurve(p.filter(x => x.e === e), { kg: 'Gewicht (kg)', 'Wdh.': 'Wiederholungen', 'Sek.': 'Sekunden', 'Min.': 'Minuten' }[e] || e, stufen)).join('')}
    ${stufen.length > 1 ? `<ol class="stufen">${stufen.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}</section>`;
}
const WERTE = { kg: ['Gewicht', 'kg'], cm: ['Bauchumfang', 'cm'], vo2: ['VO₂max', 'ml/kg/min'] };
function koerper() {
  const d = new Date(), heute = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const reihe = k => P.koerper.filter(x => x[k] != null).map(x => ({ t: new Date(x.d + 'T12:00').getTime(), v: x[k], e: WERTE[k][1] }));
  const c = k => { const n = WERTE[k][0]; const r = reihe(k); return r.length ? `<h3>${n}: ${zahl(r[r.length - 1].v)} ${r[0].e}</h3>${kurve(r, '', [])}` : ''; };
  return `<section class="karte"><div class="paar"><label class="block">Gewicht (kg)<input id="k-kg" inputmode="decimal" autocomplete="off"></label><label class="block">Bauchumfang (cm)<input id="k-cm" inputmode="decimal" autocomplete="off"></label>
    <label class="block">VO₂max<input id="k-vo2" inputmode="decimal" autocomplete="off"></label><label class="block">Datum<input id="k-d" type="date" value="${heute}" max="${heute}"></label></div>
    <button class="knopf zwei" data-a="koerperSpeichern">Eintragen</button>${Object.keys(WERTE).map(c).join('')}
    ${P.koerper.length ? '<button class="knopf zwei" data-a="werte">Einträge ansehen und löschen</button>' : ''}</section>`;
}
function sWerte() {
  return kopf('Einträge') + (P.koerper.length ? [...P.koerper].reverse().map(x => `<h2 class="abschnitt">${datum(x.d + 'T12:00')}</h2><div class="karte liste">${Object.keys(WERTE).filter(k => x[k] != null).map(k =>
    `<div class="zeile"><span><b>${zahl(x[k])} ${WERTE[k][1]}</b><small>${WERTE[k][0]}</small></span><button class="rund" data-a="wertLoeschen" data-v="${x.d}|${k}" aria-label="${WERTE[k][0]} löschen">${ICON.weg}</button></div>`).join('')}</div>`).join('') : '<p class="leise">Noch keine Einträge.</p>');
}

/* Liniendiagramm (SVG). Stufenwechsel: Linie unterbrochen, Nummer am Beginn der Stufe */
let kurven = [];
function kurve(p, titel, stufen) {
  const B = 320, H = 170, l = 38, r = 14, o = stufen.length > 1 ? 26 : 12, u = 26;
  let lo = Math.min(...p.map(x => x.v)), hi = Math.max(...p.map(x => x.v));
  const roh = Math.max(hi - lo, 2) / 3, zehn = 10 ** Math.floor(Math.log10(roh));
  const s = Math.max([1, 2, 5, 10].map(x => x * zehn).find(x => x >= roh), 1);
  lo = Math.max(0, Math.floor(lo / s) * s); hi = Math.ceil(hi / s) * s; if (lo === hi) hi += s;
  if (hi - lo < 2 * s) { if (lo >= s) lo -= s; else hi += s; }
  const t0 = p[0].t, t1 = p[p.length - 1].t;
  const x = t => t1 === t0 ? (l + B - r) / 2 : l + 6 + (t - t0) / (t1 - t0) * (B - r - l - 12), y = v => o + (hi - v) / (hi - lo) * (H - o - u);
  let g = '';
  for (let v = lo; v <= hi + 1e-9; v += s) g += `<line class="g" x1="${l}" x2="${B - r}" y1="${y(v)}" y2="${y(v)}"/><text x="${l - 7}" y="${y(v) + 4.5}" text-anchor="end">${zahl(v)}</text>`;
  const teile = [];
  p.forEach((q, k) => { if (!k || q.stufe !== p[k - 1].stufe) teile.push([]); teile[teile.length - 1].push(q); });
  let letztX = -99;
  for (const t of teile) {
    if (stufen.length > 1) {
      const sx = x(t[0].t);
      g += `<line class="w" x1="${sx}" x2="${sx}" y1="${o - 6}" y2="${H - u}"/>`;
      if (sx - letztX > 16) { g += `<text class="nr" x="${sx}" y="14" text-anchor="middle">${stufen.indexOf(t[0].stufe) + 1}</text>`; letztX = sx; }
    }
    g += `<polyline points="${t.map(q => `${x(q.t).toFixed(1)},${y(q.v).toFixed(1)}`).join(' ')}"/>`;
    if (p.length <= 24) g += t.map(q => `<circle cx="${x(q.t)}" cy="${y(q.v)}" r="4"/>`).join('');
  }
  const e = p[p.length - 1];
  g += `<circle class="ende" cx="${x(e.t)}" cy="${y(e.v)}" r="5.5"/>`;
  g += t1 === t0 ? `<text x="${x(t0)}" y="${H - 6}" text-anchor="middle">${datumKurz(t0)}</text>` : `<text x="${l}" y="${H - 6}">${datumKurz(t0)}</text><text x="${B - r}" y="${H - 6}" text-anchor="end">${datumKurz(t1)}</text>`;
  kurven.push(p.map(q => ({ x: x(q.t), y: y(q.v), txt: `${datum(q.t)}: ${zahl(q.v)} ${q.e}${q.zusatz ? ', ' + q.zusatz : ''}${stufen.length > 1 ? ' – ' + q.stufe : ''}` })));
  return `<figure class="kurve" data-k="${kurven.length - 1}">${titel ? `<figcaption>${titel}</figcaption>` : ''}<svg viewBox="0 0 ${B} ${H}" role="img" aria-label="${esc(titel || 'Verlauf')}: zuletzt ${zahl(e.v)} ${esc(e.e)}">${g}<circle class="zeiger" r="7" hidden/></svg><p class="wert"></p></figure>`;
}

const TABSEITEN = { heute: sHeute, plaene: sPlaene, wissen: sWissenListe, ich: () => { kurven = []; return sIch(); } };
const SEITEN = { ergebnis: sErgebnis, nachricht: sNachricht, plan: sPlan, vorlage: sVorlage, editor: sEditor, bibliothek: sBibliothek, uebung: sUebung, eigene: sEigene, wissen: sWissen, erkenntnis: sErkenntnis, werte: sWerte };

/* ============ Aktionen ============ */
const itemVon = v => { const [ei, k, d] = v.split('|').map(Number); return { liste: E.einheiten[ei].items, k, d, it: E.einheiten[ei].items[k] }; };
const editorNeu = () => zeigen(false);
function eingabeSetzen(k, v) {
  const L = lage(), e = S.eingabe;
  const alt = L.t.kg ? zielFuer(L.u, L.st, e.kg ?? 0) : null;
  e[k] = v;
  if (k === 'kg' && L.t.kg) {              // Ziel passt sich dem gewählten Gewicht an
    const neu = zielFuer(L.u, L.st, e.kg ?? 0);
    if (e.w === alt && neu !== alt) { e.w = neu; $('#f-w').value = neu; }
  }
  $('#zieltext').textContent = zielText(L);
}
function zaehlen(k, d) {
  const { u, t, st } = lage(), v = S.eingabe[k];
  let n;
  if (k === 'kg' && t.koerper) n = d > 0 ? hantelRauf(v || 0) ?? v : hantelRunter(v || 0);
  else if (k === 'kg' && S.art === 'bodyweight' && u.typ === 'frei') n = d > 0 ? hantelRauf(v || 0) ?? rund(v + 2) : hantelRunter(v || 0);
  else n = Math.max(0, rund((v ?? 0) + d * (k === 'kg' ? schrittVon(u, st) : k === 's' || u.typ === 'halten' ? 5 : 1)));
  $('#f-' + k).value = zahl(n);
  eingabeSetzen(k, n); trainingSichern();
}

let weiterAb = 0;
const AKTION = {
  person(v) {
    const erster = !db.erster;
    db.person = v; P = db.daten[v]; db.erster = true; sichern();
    navigator.storage?.persist?.().catch(() => {});
    seite.tab = 'heute';
    seite.stapel = erster ? [{ s: 'nachricht', voll: true, nr: 0 }] : [];
    if (!erster) nachrichtPruefen();
    zeigen();
  },
  personWechseln() { AKTION.person(db.person === 'steffen' ? 'elena' : 'steffen'); toast(`Jetzt im Bereich von ${NAMEN[db.person]}`); },
  tab(v) { seite.tab = v; seite.stapel = []; F.monat = null; nachrichtPruefen(); zeigen(); },
  zurueck,
  dialogNein() { $('#dialog').hidden = true; }, dialogJa() { $('#dialog').hidden = true; dialogJa(); },

  start(art) { const p = aktiverPlan(art); trainingStarten(p.id, naechsteEinheit(p)); },
  startEinheit(v) { const [id, ei] = v.split('|'); trainingStarten(id, +ei); },
  abbrechen() { frage('Training wirklich abbrechen? Es wird dann nicht gezählt.', 'Training abbrechen', 'Weiter trainieren', () => { S = null; db.laufend = null; sichern(); seite.tab = 'heute'; zeigen(); }); },
  wahl(v) { S.items[S.i].uebung = v; satzVorbereiten(); trainingSichern(); zeigen(); },
  weiter() {
    if (Date.now() - weiterAb < 350) return;  // versehentlicher Doppeltipp
    weiterAb = Date.now();
    if (S.phase === 'pause') { S.phase = S.items[S.i].uebung ? 'satz' : 'wahl'; trainingSichern(); return zeigen(); }
    satzFertig();
  },
  alternative,
  stoppuhr() { stoppuhr(); trainingSichern(); zeigen(false); },
  minus(k) { zaehlen(k, -1); }, plus(k) { zaehlen(k, 1); },
  leichterJa() {
    const it = S.items[S.i], alt = it.uebung;
    uebungAblegen(true);
    if (!it.tmp) S.stufen.push([alt, S.angebot]);
    it.uebung = S.angebot; it.neuTest = !it.tmp; S.satz = 0; S.pauseMin = it.pause;
    satzVorbereiten(); S.phase = 'pause'; S.pauseAb = Date.now(); trainingSichern(); zeigen();
  },
  leichterNein() { weiterGehen(true); },
  vorschlagJa(k) { const v = seite.stapel[0].vorschlaege[k]; v.antwort = true; vorschlagAnnehmen(v); sichern(); zeigen(false); },
  vorschlagNein(k) { seite.stapel[0].vorschlaege[k].antwort = false; zeigen(false); },
  ergebnisZu() { seite.stapel = []; nachrichtPruefen(); zeigen(); },
  nachrichtZu(v) { const nr = +v; if (nr && !P.gelesen.includes(nr)) P.gelesen.push(nr); sichern(); seite.stapel.pop(); nachrichtPruefen(); zeigen(); },
  nachricht(v) { oeffnen({ s: 'nachricht', voll: true, nr: +v }); },

  plan(id) { oeffnen({ s: 'plan', id }); },
  planAktiv(id) { P.aktiv[planHolen(id).art] = id; sichern(); zeigen(false); toast('Plan ist jetzt aktiv.'); },
  planNeu() { oeffnen({ s: 'vorlage' }); },
  vorlage(id) { editorStarten(id); oeffnen({ s: 'editor' }); },
  planBearbeiten(id) { E = kopie(planHolen(id)); oeffnen({ s: 'editor' }); },
  planLoeschen(id) {
    frage('Diesen Plan löschen? Deine Trainings bleiben erhalten.', 'Löschen', 'Behalten', () => {
      P.plaene = P.plaene.filter(p => p.id !== id);
      for (const a in P.aktiv) if (P.aktiv[a] === id) P.aktiv[a] = 'std-' + a;
      sichern(); zurueck();
    });
  },
  planArt(a) { E.art = a; editorNeu(); },
  planSpeichern() {
    E.name = E.name.trim() || 'Mein Plan';
    const einheiten = E.einheiten.filter(e => e.items.length);
    if (!einheiten.length) return toast('Füge zuerst eine Übung hinzu.');
    E.einheiten = einheiten;
    for (const a in P.aktiv) if (P.aktiv[a] === E.id && a !== E.art) P.aktiv[a] = 'std-' + a;
    const k = P.plaene.findIndex(p => p.id === E.id);
    if (k >= 0) P.plaene[k] = E; else { P.plaene.push(E); P.aktiv[E.art] = E.id; }
    sichern(); toast(k >= 0 ? 'Plan gespeichert.' : 'Plan gespeichert und aktiv.');
    seite.stapel = [{ s: 'plan', id: E.id }]; E = null; zeigen();
  },
  itemHoch(v) { const { liste, k } = itemVon(v); liste.splice(k - 1, 0, liste.splice(k, 1)[0]); editorNeu(); },
  itemRunter(v) { const { liste, k } = itemVon(v); liste.splice(k + 1, 0, liste.splice(k, 1)[0]); editorNeu(); },
  itemWeg(v) { const { liste, k } = itemVon(v); liste.splice(k, 1); editorNeu(); },
  itemSaetze(v) { const { it, d } = itemVon(v); it.saetze = Math.min(10, Math.max(1, it.saetze + d)); editorNeu(); },
  itemPause(v) { const { it, d } = itemVon(v); it.pause = Math.min(10, Math.max(0, (it.pause || 0) + d * 0.5)) || null; editorNeu(); },
  itemAw(v) { const { it } = itemVon(v); it.aw = !it.aw; editorNeu(); },
  itemNeu(ei) { F.suche = ''; F.ort = E.art === 'studio' ? 'Studio' : 'Zuhause'; oeffnen({ s: 'bibliothek', ei: +ei }); },
  itemWahl(name) {
    const l = E.einheiten[seite.stapel[seite.stapel.length - 1].ei].items, k = l.findIndex(i => i.uebung === name);
    if (k >= 0) l.splice(k, 1); else l.push({ uebung: name, saetze: ueb(name).typ === 'cardio' ? 1 : 3, pause: 1.5, hinweis: null, aw: false });
    $('#bibliste').innerHTML = bibListe();
  },

  bibliothek() { F.suche = ''; F.ort = null; oeffnen({ s: 'bibliothek' }); },
  ort(o) { F.ort = F.ort === o ? null : o; zeigen(false); },
  uebung(name) { oeffnen({ s: 'uebung', name }); },
  eigeneUebung() { oeffnen({ s: 'eigene', name: F.suche, typ: 'geraet_gross', teil: 'Brust', ort: 'Studio' }); },
  eigen(v) { const [k, x] = v.split('|'); seite.stapel[seite.stapel.length - 1][k] = x; zeigen(false); },
  eigeneSpeichern() {
    const o = seite.stapel[seite.stapel.length - 1], name = o.name.trim();
    if (!name) return toast('Bitte einen Namen eintippen.');
    if (alleUebungen().some(u => u.name.toLowerCase() === name.toLowerCase())) return toast('Diese Übung gibt es schon.');
    P.uebungen.push({ name, koerperteil: o.teil, ort: o.ort, typ: o.typ, anleitung: null, einfacher: null, schwerer: null, zusatzgewicht: false, alternative: null, hinweis: null });
    sichern(); F.suche = '';
    const vor = seite.stapel[seite.stapel.length - 2];
    zurueck();
    if (vor.ei != null) AKTION.itemWahl(name);
    toast(`„${name}“ ist jetzt in der Bibliothek.`);
  },

  wissen(nr) { oeffnen({ s: 'wissen', nr }); },
  erkenntnisNeu() { oeffnen({ s: 'erkenntnis', nr: null, titel: '', text: '', tipp: '' }); },
  erkenntnisBearbeiten(nr) { const { titel, text, tipp } = karte(nr); oeffnen({ s: 'erkenntnis', nr, titel, text, tipp }); },
  erkenntnisSpeichern() {
    const o = seite.stapel[seite.stapel.length - 1], neu = { titel: o.titel.trim(), text: o.text.trim(), tipp: o.tipp.trim() };
    if (!neu.titel) return toast('Bitte einen Titel eintippen.');
    if (o.nr) Object.assign(karte(o.nr), neu); else P.wissen.unshift({ nr: 'e' + Date.now(), ...neu });
    sichern(); zurueck(); toast('Gespeichert.');
  },
  erkenntnisLoeschen(nr) {
    frage('Diese Erkenntnis löschen?', 'Löschen', 'Behalten', () => { P.wissen = P.wissen.filter(k => k.nr !== nr); sichern(); zurueck(); });
  },
  stufeWaehlen(v) {
    const test = !(v.endsWith(MIT) && (ueb(v.replace(MIT, '')).typ !== 'halten' || stand(v.replace(MIT, '')).ziel != null));
    frage(`„${v}“ als deine Stufe festlegen? Das gilt für alle deine Pläne. ${test ? 'Beim nächsten Training machst du dafür einen neuen Kennenlern-Test.' : `Du startest mit ${HANTELN[0]} kg.`}`, 'Festlegen', 'Nicht ändern', () => { stufeFestlegen(v); sichern(); zeigen(false); toast('Deine Stufe ist festgelegt.'); }, true);
  },
  werte() { oeffnen({ s: 'werte' }); },
  wertLoeschen(v) {
    const [d, k] = v.split('|'), x = P.koerper.find(e => e.d === d);
    frage(`${WERTE[k][0]} ${zahl(x[k])} ${WERTE[k][1]} vom ${datum(d + 'T12:00')} löschen?`, 'Löschen', 'Behalten', () => {
      delete x[k];
      P.koerper = P.koerper.filter(e => Object.keys(WERTE).some(w => e[w] != null));
      sichern(); zeigen(false);
    });
  },
  monat(d) { const m = F.monat ? new Date(F.monat) : new Date(); F.monat = new Date(m.getFullYear(), m.getMonth() + +d, 1).getTime(); zeigen(false); },
  studio() { P.studio = !P.studio; sichern(); zeigen(false); },
  koerperSpeichern() {
    const kg = lesen($('#k-kg').value), cm = lesen($('#k-cm').value), vo2 = lesen($('#k-vo2').value), d = $('#k-d').value;
    if (!d || (!kg && !cm && !vo2)) return toast('Bitte mindestens einen Wert eintragen.');
    let x = P.koerper.find(e => e.d === d);
    if (!x) { x = { d }; P.koerper.push(x); P.koerper.sort((a, b) => a.d < b.d ? -1 : 1); }
    if (kg) x.kg = kg; if (cm) x.cm = cm; if (vo2) x.vo2 = vo2;
    sichern(); zeigen(false); toast('Eingetragen.');
  }
};

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]');
  if (b && !b.disabled) return AKTION[b.dataset.a](b.dataset.v);
  const f = ev.target.closest('.kurve');
  if (f) {                                 // Punkt antippen zeigt Datum und Wert
    const s = f.querySelector('svg'), q = s.getBoundingClientRect(), x = (ev.clientX - q.left) / q.width * 320;
    const p = kurven[f.dataset.k].reduce((a, c) => Math.abs(c.x - x) < Math.abs(a.x - x) ? c : a), z = s.querySelector('.zeiger');
    z.removeAttribute('hidden'); z.setAttribute('cx', p.x); z.setAttribute('cy', p.y);
    f.querySelector('.wert').textContent = p.txt;
  }
});
document.addEventListener('input', ev => {
  const e = ev.target, o = seite.stapel[seite.stapel.length - 1];
  if (e.dataset.f && S) {
    let v = lesen(e.value);
    if (v != null && e.dataset.f !== 'kg') v = Math.round(v);
    eingabeSetzen(e.dataset.f, v); trainingSichern();
  } else if (e.id === 'suche') { F.suche = e.value; $('#bibliste').innerHTML = bibListe(); }
  else if (e.dataset.o) o[e.dataset.o] = e.value;
  else if (e.id === 'planname') E.name = e.value;
  else if (e.id === 'eigenname') o.name = e.value;
});
document.addEventListener('change', ev => { if (ev.target.id === 'kurve') { F.kurve = ev.target.value; zeigen(false); } });
document.addEventListener('focusin', ev => { if (ev.target.dataset.f) setTimeout(() => ev.target.select(), 0); });

/* Uhren im Training */
function ticken() {
  const u = $('#uhr'), p = $('#pausenuhr');
  if (u && S?.uhr) u.textContent = uhrzeit(Date.now() - S.uhr);
  if (p && S) p.textContent = uhrzeit(Date.now() - S.pauseAb);
}
setInterval(ticken, 250);

/* ============ Start ============ */
/* Unterbrochenes Training fortsetzen (iPhones beenden Apps im Hintergrund), nach 6 Stunden verwerfen */
if (S && (!P || Date.now() - S.akt > 6 * 36e5)) { S = null; db.laufend = null; sichern(); }
if (P) nachrichtPruefen();
zeigen();
document.addEventListener('visibilitychange', () => { if (!document.hidden && P && !S && !seite.stapel.length && seite.tab === 'heute') zeigen(false); });
/* Offline-Betrieb; beim Öffnen und Zurückkehren sofort nach einer neuen Version suchen */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' }).then(r => {
  const suchen = () => { if (!document.hidden && navigator.onLine) r.update().catch(() => {}); };
  suchen();
  document.addEventListener('visibilitychange', suchen);
}).catch(() => {});
