# Uhr – Stream Deck + Plugin

Zeigt auf einem Drehregler des Stream Deck + die Uhrzeit groß in der Mitte, darüber die Wochentage als
Anfangsbuchstaben (M D M D F S S, heute farbig markiert) und darunter das Datum als TT.MM.JJJJ.

![Touchstreifen mit vier Uhren in den Designs Klar, Digital, Klassisch und Punktmatrix](docs/uhr.png)

## Designs

![Alle acht Designs mit Sekunden](docs/uhr-designs.png)

*Oben: Klar, Dünn, Technisch, Kräftig. Unten: Terminal, Klassisch, Digital, Punktmatrix.*

| Design      | Schrift                                    | Standardfarbe |
| ----------- | ------------------------------------------ | ------------- |
| Klar        | Segoe UI Semibold                          | Blau          |
| Dünn        | Segoe UI Light                             | Blau          |
| Technisch   | Bahnschrift                                | Orange        |
| Kräftig     | Impact                                     | Rot           |
| Terminal    | Consolas, Zeit farbig                      | Grün          |
| Klassisch   | Cambria (Serifen), Zeit farbig             | Gold          |
| Digital     | gezeichnete 7-Segment-Anzeige mit Schatten | Grün          |
| Punktmatrix | gezeichnete 5 × 7-Punktmatrix              | Orange        |

Digital und Punktmatrix werden als Formen gezeichnet und brauchen keine Schriftart.

## Bedienung

| Geste                | Wirkung                                   |
| -------------------- | ----------------------------------------- |
| Regler drehen        | Design wechseln (Name wird kurz angezeigt) |
| Touchstreifen tippen | nächstes Design                           |
| Regler drücken       | Sekunden an/aus                           |

Einstellungen (Property Inspector): **Design**, **Farbe** (passend zum Design oder fest), **Sekunden**.

## Voraussetzungen

- Windows 10/11 oder macOS 12 oder neuer
- Stream Deck + (die Aktion braucht Drehregler und Touchstreifen)
- Stream-Deck-Software 7.1 oder neuer
- zum Selbstbauen: [Node.js 24](https://nodejs.org) (oder neuer) mit npm

Die Schrift-Designs nutzen Windows-Schriften (Segoe UI, Bahnschrift, Consolas …). Auf dem Mac wird
eine ähnliche Ersatzschrift verwendet; Digital und Punktmatrix sehen überall gleich aus.

## Installieren

1. Unter [Releases](https://github.com/thebaconing/streamdeck-plugins/releases/latest) die Datei
   `com.thebaconing.uhr.streamDeckPlugin` herunterladen (oder selbst bauen, siehe unten).
2. Die Datei doppelklicken und in der Stream-Deck-Software **Installieren** bestätigen.
3. In der Aktionsliste die Kategorie **Uhr** öffnen und **Uhr** auf einen Drehregler ziehen.

## Selbst bauen

```sh
cd streamdeck-uhr
npm install          # Abhängigkeiten holen (einmalig)
npm run pack         # baut das Plugin und erzeugt com.thebaconing.uhr.streamDeckPlugin
```

Die erzeugte Datei liegt im Ordner `streamdeck-uhr/` und wird wie oben per Doppelklick installiert.

## Entwicklung

```sh
npm install
npm run build        # bündelt src/ nach com.thebaconing.uhr.sdPlugin/bin/plugin.js
npx streamdeck link com.thebaconing.uhr.sdPlugin   # einmalig: Plugin in Stream Deck einhängen
npm run watch        # neu bauen und Plugin bei Änderungen neu starten
npm run validate     # Manifest/Layouts prüfen
npm run pack         # .streamDeckPlugin-Datei erzeugen
npm run icons        # SVG-Icons neu erzeugen
npm run screenshots  # README-Bilder in docs/ neu erzeugen (Windows, Edge)
node scripts/preview.ts vorschau   # alle Designs als SVG in den Ordner vorschau/
```

Aufbau: `src/render.ts` (SVG für den 200 × 100 Touchstreifen, alle Designs), `src/actions/clock-dial.ts`
(Regler-Ereignisse, gemeinsamer Sekundentakt), `src/actions/painter.ts` (schickt nur geänderte Bilder).

---

© 2026 [thebaconing](https://github.com/thebaconing)
