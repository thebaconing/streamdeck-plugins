# Stream Deck Plugins

Vier eigene Plugins für das Elgato Stream Deck, auf Deutsch, ohne Konto und ohne API-Keys.

| Plugin | Gerät | Was es kann | System |
| ------ | ----- | ----------- | ------ |
| [Fenster](streamdeck-fenster/) | jedes Stream Deck (Taste) | alle Fenster minimieren wie Win+D, zweiter Druck holt sie zurück | Windows |
| [Lautstärke](streamdeck-lautstaerke/) | Stream Deck + (Drehregler) | Lautstärke von Ausgabe/Mikrofon anzeigen und regeln, Standard-Audiogerät wechseln | Windows |
| [Uhr](streamdeck-uhr/) | Stream Deck + (Drehregler) | Uhrzeit, Wochentag und Datum in acht Designs | Windows, macOS |
| [Wetter & Schneewarnung](streamdeck-wetter/) | Stream Deck + (Drehregler) | aktuelles Wetter, Vorhersage für morgen, Warnung, wenn morgens Schnee geräumt werden muss | Windows, macOS |

Jeder Ordner ist ein eigenständiges Projekt mit eigener Anleitung: was das Plugin kann, wie es aufgebaut
ist und wie man es baut.

## So sieht es aus

So erscheinen die Anzeigen auf dem Touchstreifen des Stream Deck +, mit Beispieldaten:

### Lautstärke

![Lautstärke-Regler für Lautsprecher und Mikrofon, Stummschaltung und Geräteauswahl](streamdeck-lautstaerke/docs/lautstaerke.png)

### Uhr

![Uhr in den Designs Klar, Digital, Klassisch und Punktmatrix](streamdeck-uhr/docs/uhr.png)

### Wetter & Schneewarnung

![Wetter bei mildem Wetter und mit roter Räumwarnung](streamdeck-wetter/docs/wetter.png)

### Lauflicht über alle Regler

Liegen Lautstärke, Gerät, Uhr und Wetter nebeneinander, wandert regelmäßig ein Effekt von links nach
rechts über den ganzen Touchstreifen: **Funke** (glühender Punkt mit Funkenregen an der Ober- oder Unterkante),
**EKG** (Herzschlag-Kurve), **Radar** (Abtaststrahl, hinter dem die Zahlen wie Ziele aufleuchten) oder
**Flexfunken** (Funken sprühen wie beim Trennschleifen von links unten in Bögen nach rechts) oder **Pistolenschuss**
(Mündungsfeuer am linken Rand, die Kugel fliegt in Zeitlupe und schießt Löcher in die Zahlen). Jeder Durchlauf bekommt ein
zufälliges Muster mit anderer Farbe, anderem Tempo und anderer Form, manchmal auch doppelt. Einstellbar bei jedem Regler:

- **Lauflicht:** Zufall (alle Muster), nur Funke, EKG, Radar, Flexfunken oder Pistolenschuss, oder aus – bei allen Reglern gleich wählen.
- **Häufigkeit:** alle 5, 10 (Standard), 15 oder 30 Sekunden oder jede Minute – ebenfalls bei allen gleich.
- **Position:** Platz des Reglers in der Reihe (1 = ganz links bis 4); „automatisch“ nimmt die Spalte am Gerät.

Die Plugins sprechen dabei nicht miteinander: Jedes rechnet die Position des Effekts und das Muster aus der
Systemuhr und zeichnet nur den Ausschnitt seiner Position. Der gemeinsame Code steht in `src/lauflicht.ts`
(in Lautstärke, Uhr und Wetter identisch).

### Fenster

<img src="streamdeck-fenster/docs/taste.png" width="96" alt="Tastensymbol Alle Fenster minimieren">

## Plugins ins Stream Deck bekommen

### Weg 1: Fertige Datei installieren (empfohlen)

1. Die **Stream-Deck-Software** von Elgato installieren (Version 7.1 oder neuer):
   <https://www.elgato.com/downloads>.
2. Unter [**Releases**](https://github.com/thebaconing/streamdeck-plugins/releases/latest) die
   gewünschte `.streamDeckPlugin`-Datei herunterladen, zum Beispiel `com.thebaconing.uhr.streamDeckPlugin`.
3. Die Datei **doppelklicken**. Die Stream-Deck-Software öffnet sich und fragt, ob das Plugin installiert
   werden soll. Mit **Installieren** bestätigen.
4. In der Stream-Deck-Software rechts in der Aktionsliste die neue Kategorie suchen (z. B. „Uhr“) und die
   Aktion per Drag & Drop auf eine Taste bzw. einen Drehregler ziehen.
5. Einstellungen (Ort, Design, Schrittweite …) erscheinen unten im Fenster, wenn die Aktion angeklickt ist.

Hinweise:

- Drehregler-Aktionen (Lautstärke, Uhr, Wetter) lassen sich nur auf einem **Stream Deck +** ablegen,
  da nur dieses Drehregler und den Touchstreifen hat.
- **Lautstärke** braucht zusätzlich die **.NET-Desktop-Runtime 8** (oder neuer):
  <https://dotnet.microsoft.com/download/dotnet/8.0>. Auf vielen Windows-Rechnern ist sie schon da.
- **Aktualisieren:** einfach die neuere `.streamDeckPlugin`-Datei doppelklicken. Die Belegung bleibt erhalten.
- **Entfernen:** in der Stream-Deck-Software unter *Einstellungen → Plugins* das Plugin auswählen und
  auf das Minus-Symbol klicken.

### Weg 2: Selbst bauen und installieren

Benötigt werden:

- [Node.js 24](https://nodejs.org) (oder neuer) mit npm
- [Git](https://git-scm.com)
- nur für **Lautstärke**: [.NET SDK 8](https://dotnet.microsoft.com/download/dotnet/8.0) (oder neuer)
- die Stream-Deck-Software 7.1 oder neuer

```sh
git clone https://github.com/thebaconing/streamdeck-plugins.git
cd streamdeck-plugins/streamdeck-uhr      # oder ein anderer Plugin-Ordner
npm install
npm run pack
```

`npm run pack` baut das Plugin und legt im Plugin-Ordner eine Datei wie
`com.thebaconing.uhr.streamDeckPlugin` ab. Diese doppelklicken und wie bei Weg 1 weitermachen.

### Weg 3: Zum Entwickeln einhängen

Statt einer Installationsdatei kann der Plugin-Ordner direkt mit der Stream-Deck-Software verknüpft
werden. Änderungen am Code sind dann nach einem Neustart des Plugins sofort sichtbar.

```sh
cd streamdeck-uhr
npm install
npm run build
npx streamdeck link com.thebaconing.uhr.sdPlugin   # einmalig, legt eine Verknüpfung im Plugins-Ordner an
npx streamdeck restart com.thebaconing.uhr          # Plugin neu starten (oder Stream Deck neu starten)
npm run watch                                       # baut bei jeder Änderung neu und startet das Plugin neu
```

Wieder lösen: `npx streamdeck unlink com.thebaconing.uhr`.
Mit `npx streamdeck dev` lässt sich der Entwicklermodus der Stream-Deck-Software einschalten
(Debugging der Einstellungsseiten im Browser).

Die Plugins liegen nach der Installation hier:

- Windows: `%APPDATA%\Elgato\StreamDeck\Plugins\`
- macOS: `~/Library/Application Support/com.elgato.StreamDeck/Plugins/`

## Fehlersuche

- **Aktion fehlt in der Liste:** Stream-Deck-Software ganz beenden (auch im Infobereich) und neu starten.
- **Taste zeigt ein Warndreieck:** im Plugin-Ordner unter `logs/` steht die Fehlermeldung, z. B.
  `%APPDATA%\Elgato\StreamDeck\Plugins\com.thebaconing.uhr.sdPlugin\logs\`.
- **Lautstärke zeigt nichts an:** prüfen, ob die .NET-Runtime 8 installiert ist (`dotnet --list-runtimes`).
- **Wetter meldet „Ort nicht gefunden“:** einen größeren Ort oder die Postleitzahl eintragen.

## Aufbau des Repos

Alle Plugins sind gleich aufgebaut (Stream Deck SDK v3, TypeScript, gebündelt mit Rollup):

```text
streamdeck-<name>/
├── src/                          TypeScript-Quellen: plugin.ts (Einstieg), actions/ (Tasten/Regler), Darstellung
├── com.thebaconing.<name>.sdPlugin/
│   ├── manifest.json             Name, Aktionen, Symbole, unterstützte Systeme
│   ├── imgs/                     Symbole (SVG/PNG)
│   ├── layouts/                  Aufteilung des Touchstreifens (nur Stream Deck +)
│   ├── ui/                       Einstellungsseite (Property Inspector)
│   └── bin/                      Build-Ausgabe (wird nicht eingecheckt)
├── docs/                         Bilder für das README (npm run screenshots)
├── scripts/                      Icon-Erzeugung, README-Bilder und Hilfsskripte
├── package.json                  npm-Befehle: build, watch, validate, pack, icons
└── README.md                     Anleitung zum Plugin
```

Befehle in jedem Plugin-Ordner:

| Befehl | Wirkung |
| ------ | ------- |
| `npm install` | Abhängigkeiten installieren (einmalig) |
| `npm run build` | Plugin nach `*.sdPlugin/bin/` bauen |
| `npm run watch` | bei Änderungen neu bauen und Plugin neu starten |
| `npm run validate` | Manifest und Layouts prüfen |
| `npm run pack` | installierbare `.streamDeckPlugin`-Datei erzeugen |
| `npm run icons` | SVG-Symbole neu erzeugen |
| `npm run screenshots` | README-Bilder in `docs/` neu erzeugen (Windows, benötigt Microsoft Edge) |

---

© 2026 [thebaconing](https://github.com/thebaconing)
