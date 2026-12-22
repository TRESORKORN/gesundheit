# Gesundheit – Anleitung

Die App besteht nur aus diesen Dateien. Es gibt keinen Server, keine Konten und keinen Build-Schritt.

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css` | Seite und Design |
| `app.js` | Bildschirme und Bedienung |
| `logik.js` | Steigerungslogik und Wochenziel |
| `data.js` | Übungen, Stufen, Wissenskarten, Pläne, Nachrichten |
| `manifest.json`, `service-worker.js`, Icons (`.png`) | Installation und Offline-Betrieb |

## 1. Kostenlos auf GitHub Pages online stellen

1. Auf <https://github.com> kostenlos registrieren bzw. anmelden.
2. Oben rechts **+ → New repository**. Name z. B. `gesundheit`, Sichtbarkeit **Public**, dann **Create repository**.
3. Auf der leeren Seite **uploading an existing file** anklicken.
4. Die ZIP-Datei entpacken und den **Inhalt** des Ordners `gesundheit` ins Browserfenster ziehen. Alle Dateien liegen direkt nebeneinander, es gibt keine Unterordner.
5. **Commit changes** anklicken.
6. **Settings → Pages**. Bei *Source* **Deploy from a branch**, bei *Branch* **main** und **/ (root)** wählen, dann **Save**.
7. Nach ein bis zwei Minuten steht dort die Adresse: `https://DEIN-NAME.github.io/gesundheit/`

**Gut zu wissen:** Bei einem kostenlosen Konto muss das Repository öffentlich sein. Wer die Adresse kennt, kann also die App und die Texte darin sehen (auch die Vornamen und die Hinweise zu Knie und Füßen in den Übungen). Trainingsdaten und Körperwerte bleiben immer nur auf dem jeweiligen iPhone.

## 2. Auf dem iPhone installieren (Steffen und Elena, je einmal)

1. Die Adresse in **Safari** öffnen.
2. **Noch nicht** auf „Steffen“ oder „Elena“ tippen.
3. Unten auf **Teilen** tippen (Quadrat mit Pfeil), nach unten scrollen, **Zum Home-Bildschirm → Hinzufügen**. In neueren iOS-Versionen steckt „Teilen“ eventuell hinter den drei Punkten.
4. Safari schließen und die App **über das neue Symbol** öffnen. Erst hier die Person wählen, dann erscheint der Willkommensgruß.
5. Einmal kurz mit Internet geöffnet lassen, danach läuft sie offline.

Warum erst installieren? Safari und die App auf dem Home-Bildschirm haben getrennte Speicher. Was in Safari eingetragen wurde, fehlt in der App.

**Wichtig:** Wird das App-Symbol gelöscht, sind auch die Trainingsdaten weg. Es gibt keine Kopie.

## 3. Änderungen einspielen

1. Die gewünschte Datei ändern, z. B. einen Text in `data.js`.
2. In `service-worker.js` die Zahl um eins erhöhen: z. B. `const VERSION = 2;` → `const VERSION = 3;`
   Ohne diesen Schritt zeigen die iPhones weiter die alte, gespeicherte Version.
3. Beide Dateien auf GitHub hochladen: im Repository **Add file → Upload files**, gleichnamige Dateien werden ersetzt. Oder die Datei direkt dort öffnen und mit dem Stift bearbeiten.
4. Ein bis zwei Minuten warten. Auf dem iPhone die App mit Internet öffnen, etwa zehn Sekunden offen lassen, ganz schließen (nach oben wegwischen) und noch einmal öffnen. Beim zweiten Öffnen ist die neue Version da.

**Ausnahme Icon:** Das iPhone übernimmt das App-Icon nur beim Hinzufügen zum Home-Bildschirm. Ein geändertes Icon erscheint erst, wenn man die App entfernt und neu hinzufügt. Dabei gehen die Daten auf diesem iPhone verloren.

Die Trainingsdaten bleiben bei normalen Änderungen erhalten. Namen von Übungen in `data.js` bitte nicht nachträglich ändern, denn daran hängt der gespeicherte Fortschritt.
