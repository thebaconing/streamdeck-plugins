# Lautstärke – Stream Deck + Plugin

Zwei Drehregler-Aktionen für das Stream Deck + unter Windows:

![Touchstreifen mit vier Reglern: Lautsprecher 45 %, Mikrofon 80 %, Lautsprecher stumm, Gerät wählen mit Kopfhörer](docs/lautstaerke.png)

*Von links: Lautstärke der Ausgabe, Lautstärke des Mikrofons, Ausgabe stummgeschaltet, Audiogerät wählen
(Kopfhörer ausgewählt, wird gleich übernommen).*

## Lautstärke

Zeigt Gerät, Lautstärke in Prozent und einen Balken des aktuellen Windows-Standardgeräts – wahlweise
Ausgabe (blau) oder Eingabe/Mikrofon (grün). Änderungen aus Windows oder anderen Programmen und ein
Wechsel des Standardgeräts erscheinen sofort.

| Geste                | Wirkung                                              |
| -------------------- | ---------------------------------------------------- |
| Regler drehen        | Lautstärke (Schritt einstellbar: 1/2/5/10 %)          |
| Regler drücken       | zwischen Ausgabe und Eingabe wechseln                |
| Touchstreifen tippen | stumm an/aus                                         |

Lauter drehen hebt die Stummschaltung auf (wie die Lautstärketasten). Die Lautstärke rastet auf
Vielfache der Schrittweite ein.

## Audiogerät wählen

Wechselt das Windows-Standardgerät (Konsole + Multimedia, wie „Als Standard festlegen“).

| Geste                | Wirkung                                                  |
| -------------------- | -------------------------------------------------------- |
| Regler drehen        | durch die aktiven Geräte blättern                        |
| Regler drücken       | zwischen Ausgabe und Eingabe wechseln                    |
| Touchstreifen tippen | angezeigtes Gerät sofort übernehmen                      |

Das gewählte Gerät wird nach einer kurzen Pause übernommen (0,4/0,8/1,5 s oder „nur per Tippen“),
damit beim Durchdrehen nicht jedes Gerät einzeln aktiviert wird. Die Punktreihe zeigt alle Geräte,
der farbige Punkt ist das aktuelle Standardgerät.

## Einstellungen

Im Property Inspector (unten in der Stream-Deck-Software, wenn der Regler ausgewählt ist):

- **Lautstärke:** Gerät (Ausgabe oder Eingabe) und Schrittweite pro Rasterstufe (1/2/5/10 %)
- **Audiogerät wählen:** Gerät (Ausgabe oder Eingabe) und Übernahme-Verzögerung

## Voraussetzungen

- Windows 10 oder 11
- Stream Deck + (die Aktionen brauchen Drehregler und Touchstreifen)
- Stream-Deck-Software 7.1 oder neuer
- [.NET-Desktop-Runtime 8](https://dotnet.microsoft.com/download/dotnet/8.0) oder neuer
  (prüfen mit `dotnet --list-runtimes`)
- zum Selbstbauen zusätzlich: [Node.js 24](https://nodejs.org) (oder neuer) mit npm und das
  [.NET SDK 8](https://dotnet.microsoft.com/download/dotnet/8.0) oder neuer

## Installieren

1. Unter [Releases](https://github.com/thebaconing/streamdeck-plugins/releases/latest) die Datei
   `com.thebaconing.lautstaerke.streamDeckPlugin` herunterladen (oder selbst bauen, siehe unten).
2. Die Datei doppelklicken und in der Stream-Deck-Software **Installieren** bestätigen.
3. In der Aktionsliste die Kategorie **Lautstärke** öffnen und **Lautstärke** bzw. **Audiogerät wählen**
   auf einen Drehregler ziehen. Beide Aktionen dürfen mehrfach belegt werden, etwa ein Regler für die
   Ausgabe und einer fürs Mikrofon.

## Selbst bauen

```sh
cd streamdeck-lautstaerke
npm install          # Abhängigkeiten holen (einmalig)
npm run pack         # baut den C#-Helfer (dotnet publish) und das Plugin,
                     # erzeugt com.thebaconing.lautstaerke.streamDeckPlugin
```

Die erzeugte Datei liegt im Ordner `streamdeck-lautstaerke/` und wird wie oben per Doppelklick installiert.
Schlägt der Build bei `dotnet publish` fehl, fehlt meist das .NET SDK (`dotnet --list-sdks`).

## Aufbau

- `helper/` – kleiner C#-Helfer (.NET 8, ~170 KB), spricht die Windows Core Audio API an
  (`IAudioEndpointVolume`, `IMMNotificationClient`, zum Wechseln `IPolicyConfig`) und meldet Zustand
  per JSON-Zeilen über stdout. Ein Prozess für alle Regler.
- `src/audio.ts` – startet/überwacht den Helfer (Neustart mit Backoff), verteilt den Zustand.
- `src/render.ts`, `src/icons.ts` – SVG für den 200 × 100-Touchstreifen.
- `src/actions/volume-dial.ts`, `src/actions/device-dial.ts` – Regler-Ereignisse.

Benötigt die .NET-8-Runtime (oder neuer) unter Windows 10/11.

## Entwicklung

```sh
npm install
npm run build        # Helfer (dotnet publish) + src/ nach com.thebaconing.lautstaerke.sdPlugin/bin/
npx streamdeck link com.thebaconing.lautstaerke.sdPlugin   # einmalig: Plugin in Stream Deck einhängen
npm run watch        # TS neu bauen und Plugin bei Änderungen neu starten
npm run validate     # Manifest/Layouts prüfen
npm run pack         # .streamDeckPlugin-Datei erzeugen
npm run icons        # SVG-Icons aus src/icons.ts neu erzeugen
npm run screenshots  # README-Bild docs/lautstaerke.png aus Beispieldaten neu erzeugen (Windows, Edge)
powershell -File scripts/svg-to-png.ps1 <svg> <png> <größe>   # Marketplace-PNG per Edge rendern
```

---

© 2026 [thebaconing](https://github.com/thebaconing)
