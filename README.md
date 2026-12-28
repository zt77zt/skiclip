# Skiclip

PWA für Android/Chrome: macht aus den Aufnahmen eines Skitags ein Video von etwa 30 Sekunden
im Hochformat (1080 × 1920, MP4, ohne Ton oder mit einem eigenen Lied). Läuft komplett offline, alle Daten bleiben auf dem Handy.
Entstanden als Kopie der Segel-App Törnclip; beide laufen nebeneinander auf `zt77zt.github.io`.

App: https://zt77zt.github.io/skiclip/

## Was die App kann (Stand Schritt 2)

- **Heute**: Datum, Skigebiet, Highlight des Tages, eigener Tagestext, GPX der Ski-App
- „Heute“ führt in vier Schritten durch den Tag: Tag → Aufnahmen → Stil → Film. Es ist immer nur einer zu sehen (`src/ui/nav.ts`),
  die Android-Zurück-Taste geht genau einen Schritt zurück (`src/ui/navHistory.ts`)
- 3 bis 10 Fotos und/oder Clips (Handy oder Actioncam), Reihenfolge mit ▲ ▼, Bildunterschrift pro Aufnahme
- Fotos je 3 s mit sanfter Zoombewegung, Clips in voller Länge, von Hand kürzbar (✂️)
- Querformat-Clips und -Fotos mit unscharfem Hintergrund (Schwenk, Mitte oder ganz)
- Übergänge (klassisch, Wow, Künstlerisch) mit Stilen „Gemischt“, „Ruhig“, „Dynamisch“, „Künstlerisch“,
  Zufallsmischung ohne direkte Wiederholung, „Neu würfeln“, pro Schnitt wählbar, Auswahl pro Tag gespeichert
- Routenkarte auf schlichtem Hintergrund (Stil „Schnee“ oder „Nacht“), Skifahrer an der Spitze der Linie, Fotos auf der Karte
- Ski-Statistik aus der GPX (mit Höhe und Zeit): km auf der Piste, Höhenmeter bergab, Abfahrten (ab 50 Hm),
  Höchsttempo (über 3–5 s gemittelt, GPS-Sprünge über 130 km/h fliegen raus), Zeit auf Ski (ohne Pausen ab 10 min);
  im Gesamtfilm als Summen
- Optional ein Lied für den ganzen Urlaub (Ausnahme pro Tag möglich): Schläge werden auf dem Gerät gesucht (`src/media/beats.ts`),
  die Schnitte liegen auf betonten Schlägen (`src/render/beatPlan.ts`), Fotos stehen dann 3 bis 5 s. Jeder Tag setzt dort fort,
  wo der vorige aufhört, im Gesamtfilm läuft das Lied durch (`src/media/toernSound.ts`)
- Titelbild (Datum · Skigebiet) und Schlussbild (Highlight und Tagestext) auf Winter-Hintergrund
- Story-Bild für WhatsApp-Status/Instagram, Teilen und Teilen aus der Galerie (GPX kommt so direkt rein)
- Filmsprache DE/PL/EN (eigene Texte zweisprachig mit „/“)
- **Urlaub**: Tagesfilme speichern, Gesamtfilm mit Gesamtroute, optional Musik und Abspann (standardmäßig aus),
  Sicherung als ZIP und „Filme auslagern“
- **Mehr**: Über mich (Name, Webseite, optional PayPal/Dankeseite), optionaler KI-Helfer mit eigenem Schlüssel

## Speicher getrennt von Törnclip

Beide Apps liegen auf demselben Ursprung und teilen sich darum Speicher. Skiclip benutzt eigene Namen:

- IndexedDB `skiclip`
- localStorage-Schlüssel `skiclip.…`
- Cache für geteilte Dateien `skiclip-share`
- OPFS-Datei beim Export `skiclip-export.mp4`
- Dateinamen `skiclip-<datum>.mp4`, `skiclip-sicherung-….zip` (Manifest `skiclip.json`, Format `skiclip-backup`)
- App-Name im Manifest „Skiclip“, Scope `./` unter `/skiclip/`

## Nächste Schritte

1. ✓ Aufräumen, umbenennen, Speicher trennen
2. ✓ GPX mit Höhe: Ski-Statistik (km, Hm bergab, Abfahrten, km/h, Zeit auf Ski), Karte im Schnee-Stil verfeinern
3. Höhenprofil im Film
4. Gesamtfilm mit Summen, Abspann mit Webseite; Story-Bild und Sicherung prüfen
5. Winter-Übergänge (Schneegestöber, Pulverschnee-Wolke, Skibrille, Eiskristall, Carving-Spur), Stil „Winter“
6. Optional: KI-Helfer auf Ski umstellen (Claude Haiku 5.5, eigener Schlüssel nur auf dem Handy)

## Technik

TypeScript, Vite, Canvas 2D, WebCodecs, Mediabunny, vite-plugin-pwa (Service Worker), GitHub Pages über Actions.

```
npm ci
npm run dev        # Entwicklung, im Netz erreichbar (--host)
npm run build      # Typprüfung und Build nach dist/
npm test           # Ski-Auswertung mit echten Skitagen aus test/gpx/
```

Test-GPX: Tim Smith / MapTracks (CC BY 4.0), siehe `test/gpx/QUELLE-LIZENZ.md`.

Ortsnamen: GeoNames (CC BY 4.0), `public/data/places-eu.tsv` (erzeugt mit `scripts/make-places.cjs`).
