# Type Playground

Eine eigene Schrift aus einem Raster bauen, als OTF exportieren, damit ein Blatt setzen und auf einem Thermodrucker ausgeben. Entstanden für den Workshop «Digitale Räume» am Open House 2027 der HGK Basel FHNW.

## Starten

`index.html` in Chrome oder Edge öffnen. Es braucht keine Installation und nach dem Laden kein Internet.

## Funktionen

- **Zwei Systeme:** Module (Quadrat, Viertelkreis, Bogen usw.) und Linien.
- **Raster:** Spalten, Reihen, Zellbreite und Neigung einstellen, einzelne Rasterlinien verschieben.
- **Schrift exportieren:** OTF mit Kerning. Die Datei lässt sich hier wieder öffnen und weiterbearbeiten.
- **Entwurf sichern:** Schrift und Blatt zusammen als JSON.
- **Blatt:** direkt auf dem Papier schreiben, mit Grösse, Zeilenabstand, Ausrichtung und Tabulatoren.

Der aktuelle Stand bleibt im Browser gespeichert. Es werden keine Daten verschickt.

## Drucken

Unter «Drucker einrichten» stehen drei Wege zur Wahl:

- **Druckdialog:** für jeden am Computer installierten Drucker.
- **USB direkt** und **Seriell direkt:** für Bondrucker mit ESC/POS, nur in Chrome und Edge am Computer.

Papierrollen mit 80 mm (576 Punkte) und 58 mm (384 Punkte) werden unterstützt.

## Aufbau

HTML, CSS und JavaScript ohne Build-Schritt.

| Datei | Inhalt |
| --- | --- |
| `index.html` | Struktur |
| `style.css` | Gestaltung |
| `script.js` | Systeme, Geometrie, Schriftexport, Blatt, Druck, Oberfläche |
| `lib/` | [opentype.js](https://github.com/opentypejs/opentype.js) 1.3.4 (MIT) |

## Impressum

© 2027 [Anna Rieder](https://anna-rieder.ch/), [Lukas Hecht](https://lukashecht.ch/)
