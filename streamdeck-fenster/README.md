# Fenster – Stream Deck Plugin

Tasten-Aktion für das Stream Deck unter Windows: **Alle Fenster minimieren**.

<img src="docs/taste.png" width="144" alt="Tastensymbol: zwei Fenster mit Pfeil nach unten auf eine Linie">

Die Taste arbeitet genau wie **Win+D**: Drücken zeigt den Desktop, ein zweiter Druck holt die Fenster
in ihrer vorherigen Anordnung und Reihenfolge zurück. Bei einem Fehler zeigt die Taste das Warnsymbol.

Die Aktion passt auf jede Taste jedes Stream-Deck-Modells (auch Mini, XL, Neo und die Tasten des
Stream Deck +). Einstellungen gibt es keine.

## Voraussetzungen

- Windows 10 oder 11
- Stream-Deck-Software 7.1 oder neuer
- zum Selbstbauen: [Node.js 24](https://nodejs.org) (oder neuer) mit npm

## Installieren

1. Unter [Releases](https://github.com/thebaconing/streamdeck-plugins/releases/latest) die Datei
   `com.thebaconing.fenster.streamDeckPlugin` herunterladen (oder selbst bauen, siehe unten).
2. Die Datei doppelklicken und in der Stream-Deck-Software **Installieren** bestätigen.
3. In der Aktionsliste die Kategorie **Fenster** öffnen und **Alle Fenster minimieren** auf eine Taste ziehen.

## Selbst bauen

```sh
cd streamdeck-fenster
npm install          # Abhängigkeiten holen (einmalig)
npm run pack         # baut das Plugin und erzeugt com.thebaconing.fenster.streamDeckPlugin
```

Die erzeugte Datei liegt im Ordner `streamdeck-fenster/` und wird wie oben per Doppelklick installiert.

## Aufbau

- `com.thebaconing.fenster.sdPlugin/helper/fenster.ps1` – kleiner PowerShell-Helfer, drückt Win+D als
  echte Tastatureingabe (`SendInput`). `Shell.Application.ToggleDesktop()` meldete aus dem
  Plugin-Prozess zwar Erfolg, bewirkte aber nichts. Läuft dauerhaft, solange
  eine Taste sichtbar ist, damit nicht jeder Druck auf den PowerShell-Start warten muss.
- `src/shell.ts` – startet/überwacht den Helfer (Neustart mit Backoff), ordnet Antworten den Befehlen zu.
- `src/actions/minimize-all.ts` – Tasten-Ereignis.
- `src/icons.ts`, `scripts/make-icons.ts` – Symbol und Icon-Erzeugung.

Keine zusätzlichen Abhängigkeiten: Windows PowerShell 5.1 ist in Windows 10/11 enthalten.

## Entwicklung

```sh
npm install
npm run build        # src/ nach com.thebaconing.fenster.sdPlugin/bin/
npx streamdeck link com.thebaconing.fenster.sdPlugin   # einmalig: Plugin in Stream Deck einhängen
npm run watch        # TS neu bauen und Plugin bei Änderungen neu starten
npm run validate     # Manifest prüfen
npm run pack         # .streamDeckPlugin-Datei erzeugen
npm run icons        # SVG-Icons aus src/icons.ts neu erzeugen
npm run screenshots  # README-Bild docs/taste.png neu erzeugen (Windows, Edge)
powershell -ExecutionPolicy Bypass -File scripts/svg-to-png.ps1 <svg> <png> <größe>   # PNG per Edge rendern
```

---

© 2026 [thebaconing](https://github.com/thebaconing)
