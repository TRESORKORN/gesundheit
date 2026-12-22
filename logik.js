/* Steigerungslogik (Abschnitt 8) – reine Funktionen ohne Oberfläche.

   Stand einer Übung (st), pro Person und Übung gespeichert:
   ziel     Ziel pro Satz (Wdh., Sek. oder Min.); fehlt = noch nie gemacht
   treffer  wie oft das Ziel zuletzt hintereinander in allen Sätzen erreicht wurde
   daneben  wie oft es zuletzt hintereinander deutlich verfehlt wurde
   oben     wie oft Wechselwert bzw. obere Grenze zuletzt hintereinander erreicht wurde
   zusatz   aktuelles Zusatzgewicht bei Körpergewichts-Übungen
   gewicht  Gewicht fürs nächste Mal; letzt = zuletzt benutztes; schritt = Gewichtsschritt */

const HANTELN = [2, 4, 8, 10, 12, 16, 18, 20];

const TYPEN = {
  wdh: { name: 'Körpergewicht (Wiederholungen)', einheit: 'Wdh.', plus: 1, koerper: true, testMin: 5 },
  halten: { name: 'Halten (Sekunden)', einheit: 'Sek.', plus: 5, koerper: true, testMin: 10 },
  klimmzug_kombi: { name: 'Klimmzüge + Halten', einheit: 'Wdh.', plus: 1, koerper: true, testMin: 5 },
  geraet_gross: { name: 'Gerät, große Übung', einheit: 'Wdh.', kg: true, min: 10, max: 15, schritt: 5 },
  geraet_klein: { name: 'Gerät, kleine Übung', einheit: 'Wdh.', kg: true, min: 15, max: 20, schritt: 5 },
  frei: { name: 'Freie Gewichte', einheit: 'Wdh.', kg: true, min: 10, max: 15, schritt: 2 },
  cardio: { name: 'Ausdauer (Minuten)', einheit: 'Min.', plus: 2 }
};

const rund = x => Math.round(x * 100) / 100;
const hantelRauf = kg => HANTELN.find(h => h > kg) ?? null;
const hantelRunter = kg => HANTELN.filter(h => h < kg).pop() ?? 0;

/* Geräte mit Gegengewicht: weniger kg = schwerer */
const richtung = u => /weniger Gegengewicht = schwerer/.test(u.hinweis || '') ? -1 : 1;

function leiterStufe(leitern, name, zusatz) {
  return leitern.find(l => l.variante === (zusatz > 0 ? name + ' mit Zusatzgewicht' : name)) || null;
}

/* Ziel-Wiederholungen für das tatsächlich gewählte Gewicht */
function zielFuer(u, st, kg) {
  const t = TYPEN[u.typ], r = richtung(u);
  if (st.ziel == null) return t.min;
  if ((kg - st.gewicht) * r > 0) return t.min;                                   // selbst erhöht
  if (kg === st.letzt && (st.gewicht - st.letzt) * r > 0) return t.max;          // Vorschlag nicht angenommen
  return st.ziel;
}

const schrittVon = (u, st) => st.schritt || TYPEN[u.typ].schritt;

/* Aufwärmgewicht: ca. 75 %, gerundet auf den Schritt. null = noch unbekannt */
function aufwaermGewicht(u, st) {
  if (st.gewicht == null) return null;
  const s = schrittVon(u, st), faktor = richtung(u) < 0 ? 1.25 : 0.75;
  return rund(Math.round(st.gewicht * faktor / s) * s);
}

function neuesGewicht(u, st, rauf, zuhause) {
  const r = richtung(u) * (rauf ? 1 : -1);
  let kg;
  if (zuhause && u.typ === 'frei') kg = r > 0 ? hantelRauf(st.gewicht) : hantelRunter(st.gewicht);
  else kg = rund(st.gewicht + r * schrittVon(u, st));
  if (kg == null || kg < 0 || (kg === 0 && !u.zusatzgewicht && richtung(u) > 0)) return null;
  return kg;
}

/* Wertet eine komplett gemachte Übung aus.
   saetze: Arbeitssätze [{w, kg}]   (w = Wdh./Sek./Min., kg = Gewicht bzw. Zusatzgewicht)
   Ergebnis: { st, meldung: 'test'|'neu'|'gleich'|'erreicht'|'gewicht'|null, delta, vorschlag } */
function auswerten(u, alt, saetze, { leitern = [], zuhause = false } = {}) {
  const t = TYPEN[u.typ], st = { treffer: 0, daneben: 0, oben: 0, ...alt };
  const w = saetze.map(s => s.w), n = w.length;
  const alle = x => w.every(v => v >= x), summe = w.reduce((a, b) => a + b, 0);
  const neu = st.ziel == null;
  const erg = (meldung, mehr = {}) => ({ st, meldung, vorschlag: null, ...mehr });
  if (!n || (summe === 0 && !(neu && t.koerper))) return { st: alt, meldung: null, vorschlag: null }; // ausgelassen
  const deutlich = ziel => summe < 0.8 * ziel * n;

  if (u.typ === 'cardio') {
    if (neu) { st.ziel = w[0]; return erg('test'); }
    if (!alle(st.ziel)) { st.treffer = 0; return erg('gleich'); }
    if (++st.treffer < 2) return erg('erreicht');
    st.treffer = 0; st.ziel += t.plus;
    return erg('neu');
  }

  if (t.koerper) {
    if (neu) {
      st.ziel = Math.max(1, Math.round(w[0] * 0.7));
      return erg('test');
    }
    const kg = saetze[n - 1].kg || 0;
    if (kg !== (st.zusatz || 0)) {            // Zusatzgewicht selbst geändert: Geschafftes ist das neue Ziel
      Object.assign(st, { zusatz: kg, ziel: Math.max(1, Math.min(...w)), treffer: 0, daneben: 0, oben: 0 });
      return erg('neu');
    }
    const stufe = leiterStufe(leitern, u.name, kg), wechsel = stufe && parseInt(stufe.wechsel_bei, 10);
    if (wechsel && alle(wechsel)) st.oben++; else st.oben = 0;
    if (st.oben >= 2) {
      let v = null;
      if (kg > 0 || /mit Zusatzgewicht$/.test(u.schwerer || '')) {
        const next = hantelRauf(kg);
        if (next) v = { art: 'zusatz', name: u.name, kg: next, ziel: u.typ === 'halten' ? Math.round(Math.min(...w) * 0.7) : 10 };
      } else if (u.schwerer) v = { art: 'stufe', name: u.name, nach: u.schwerer };
      if (v) {                                // bei „Nein“ bleibt alles, beim nächsten Erreichen wird wieder gefragt
        Object.assign(st, { oben: 1, treffer: 1, daneben: 0 });
        return erg('erreicht', { vorschlag: v });
      }
    }
    if (alle(st.ziel)) {
      st.daneben = 0;
      if (++st.treffer < 2) return erg('erreicht');
      st.treffer = 0; st.ziel += t.plus;
      return erg('neu');
    }
    st.treffer = 0;
    st.daneben = deutlich(st.ziel) ? st.daneben + 1 : 0;
    if (st.daneben >= 2) {
      const vorher = st.ziel;
      st.daneben = 0;
      st.ziel = Math.max(Math.min(st.ziel, t.plus), st.ziel - t.plus);
      return erg(st.ziel < vorher ? 'neu' : 'gleich');
    }
    return erg('gleich');
  }

  /* Gewichte (Studio) */
  const kg = saetze[n - 1].kg || 0, r = richtung(u);
  if (neu) Object.assign(st, { gewicht: kg, letzt: kg, ziel: t.min });
  else {
    const ziel = zielFuer(u, st, kg), mehr = rund((kg - st.letzt) * r);
    if (mehr > 0 && kg !== st.gewicht) st.schritt = mehr;                        // eigenen Schritt lernen
    if (kg !== st.gewicht) Object.assign(st, { ziel, treffer: 0, daneben: 0, oben: 0 });
    st.gewicht = st.letzt = kg;
  }
  st.oben = alle(t.max) ? st.oben + 1 : 0;
  if (st.oben >= 2) {
    const next = neuesGewicht(u, st, true, zuhause);
    if (next != null) {
      const delta = rund(next - st.gewicht);
      Object.assign(st, { gewicht: next, ziel: t.min, treffer: 0, daneben: 0, oben: 0 });
      return erg('gewicht', { delta });
    }
  }
  if (alle(st.ziel)) {
    st.daneben = 0;
    if (++st.treffer < 2 || st.ziel >= t.max) return erg(neu ? 'test' : 'erreicht');
    st.treffer = 0; st.ziel++;
    return erg('neu');
  }
  st.treffer = 0;
  st.daneben = deutlich(st.ziel) ? st.daneben + 1 : 0;
  if (st.daneben >= 2) {
    st.daneben = 0;
    if (st.ziel > t.min) { st.ziel--; return erg('neu'); }
    const next = neuesGewicht(u, st, false, zuhause);
    if (next != null) {
      const delta = rund(next - st.gewicht);
      st.gewicht = next;
      return erg('gewicht', { delta });
    }
  }
  return erg(neu ? 'test' : 'gleich');
}

/* Nach 14 Tagen Pause: etwa 10 % niedriger, Gewicht bleibt */
function nachPause(st) {
  if (st.ziel == null) return st;
  return { ...st, ziel: Math.max(1, Math.min(st.ziel - 1, Math.round(st.ziel * 0.9))), treffer: 0, daneben: 0, oben: 0 };
}

/* Datum / Woche (Montag bis Sonntag) */
const tagStart = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const wochenStart = t => { const d = tagStart(t); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const tageZwischen = (a, b) => Math.round((tagStart(b) - tagStart(a)) / 864e5);

function woche(workouts, regeln, jetzt) {
  const ab = wochenStart(jetzt).getTime();
  const w = workouts.filter(x => x.t >= ab).sort((a, b) => a.t - b.t);
  const art = w.length ? w[0].art : null, regel = regeln[art || 'bodyweight'];
  const zahl = w.filter(x => x.art === art).length;
  return {
    art, ziel: regel.ziel, gemacht: Math.min(zahl, regel.ziel), liste: w,
    extra: Math.max(0, zahl - regel.ziel) + (w.length - zahl),
    genug: regel.max != null && zahl >= regel.max
  };
}

if (typeof module !== 'undefined') module.exports = { HANTELN, TYPEN, auswerten, zielFuer, aufwaermGewicht, nachPause, woche, leiterStufe, hantelRauf, hantelRunter, richtung };
