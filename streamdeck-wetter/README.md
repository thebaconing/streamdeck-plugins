# Wetter & Schneewarnung – Stream Deck + Plugin

Zeigt auf einem Drehregler des Stream Deck + das aktuelle Wetter, die Vorhersage für morgen und warnt,
wenn bis zur eingestellten Räumzeit genug Neuschnee fällt.

![Touchstreifen: Übersicht und Detail bei mildem Wetter, dann Übersicht und Detail mit roter Räumwarnung](docs/wetter.png)

*Links ein milder Tag (Übersicht und Detail morgen), rechts dieselben Ansichten mit Räumwarnung bei 12 cm
Neuschnee. Beispieldaten.*

## Ansichten

- **Übersicht:** links aktuelle Temperatur mit Wettersymbol, rechts das Symbol für morgen mit Höchst-/Tiefstwert – bei Räumwarnung auf rotem (bzw. gelbem) Feld mit Schneeschaufel und Neuschneemenge.
- **Detail morgen:** Höchst-/Tiefstwert, Wetter, Regenwahrscheinlichkeit, Niederschlag, Wind und Neuschnee bis zur Räumzeit; bei Warnung mit Schaufel im Titel und rotem Hintergrund.

## Bedienung

| Geste              | Wirkung                                         |
| ------------------ | ----------------------------------------------- |
| Regler drehen      | Ansicht wechseln: Übersicht ↔ Detail morgen     |
| Touchstreifen tippen | nächste Ansicht                               |
| Regler drücken     | sofort aktualisieren (sonst alle 15 Minuten)    |

Einstellungen (Property Inspector): **Ort** (Name oder PLZ), **Warnen ab** (cm Neuschnee), **Räumen bis** (Uhrzeit).

## Schneewarnung

Summiert wird der stündliche Neuschnee von Open-Meteo von 18 Uhr am Vorabend (frühestens ab jetzt)
bis zur Räumzeit. Vor der Räumzeit gilt das für „heute früh“, danach für „morgen früh“.

- ab dem Grenzwert: rote Warnung „Räumen morgen früh!“ mit Schneeschaufel
- ab der Hälfte: gelber Hinweis „Evtl. räumen“

## Voraussetzungen

- Windows 10/11 oder macOS 12 oder neuer
- Stream Deck + (die Aktion braucht Drehregler und Touchstreifen)
- Stream-Deck-Software 7.1 oder neuer
- Internetverbindung (Wetterdaten von Open-Meteo, kein Konto und kein API-Key nötig)
- zum Selbstbauen: [Node.js 24](https://nodejs.org) (oder neuer) mit npm

## Installieren

1. Unter [Releases](https://github.com/thebaconing/streamdeck-plugins/releases/latest) die Datei
   `com.thebaconing.wetter.streamDeckPlugin` herunterladen (oder selbst bauen, siehe unten).
2. Die Datei doppelklicken und in der Stream-Deck-Software **Installieren** bestätigen.
3. In der Aktionsliste die Kategorie **Wetter & Schneewarnung** öffnen und **Wetter** auf einen
   Drehregler ziehen.
4. Den Regler anklicken und unten im Property Inspector den **Ort** eintragen (z. B. „Hamburg“ oder eine
   Postleitzahl). Bis dahin zeigt der Regler „Ort in den Einstellungen setzen“.

## Selbst bauen

```sh
cd streamdeck-wetter
npm install          # Abhängigkeiten holen (einmalig)
npm run pack         # baut das Plugin und erzeugt com.thebaconing.wetter.streamDeckPlugin
```

Die erzeugte Datei liegt im Ordner `streamdeck-wetter/` und wird wie oben per Doppelklick installiert.

## Entwicklung

```sh
npm install
npm run build        # bündelt src/ nach com.thebaconing.wetter.sdPlugin/bin/plugin.js
npx streamdeck link com.thebaconing.wetter.sdPlugin   # einmalig: Plugin in Stream Deck einhängen
npm run watch        # neu bauen und Plugin bei Änderungen neu starten
npm run validate     # Manifest/Layouts prüfen
npm run pack         # .streamDeckPlugin-Datei erzeugen
npm run icons        # SVG-Icons aus src/icons.ts neu erzeugen
npm run screenshots  # README-Bild docs/wetter.png aus Beispieldaten neu erzeugen (Windows, Edge)
```

Aufbau: `src/weather.ts` (Open-Meteo-Abruf, Schneelogik), `src/render.ts` (SVG für den 200 × 100 Touchstreifen),
`src/icons.ts` (Wettersymbole), `src/actions/weather-dial.ts` (Regler-Ereignisse).

Wetterdaten: [Open-Meteo](https://open-meteo.com) (kostenlos, ohne API-Key).

---

© 2026 [thebaconing](https://github.com/thebaconing)
