# Test-GPX für Skiclip: Quelle und Lizenz

Alle drei Dateien stammen aus dem Repository **TimSmithCH/MapTracks**
(https://github.com/TimSmithCH/MapTracks), Lizenz **CC BY 4.0**
(https://github.com/TimSmithCH/MapTracks/blob/master/LICENSE.md).
Echte Strava-Aufzeichnungen (Typ AlpineSki), vom Autor bereinigt und gekürzt.
Namensnennung bei Weitergabe: „GPX: Tim Smith / MapTracks, CC BY 4.0“.

| Datei | Original | Ort | Zeit (UTC) | Höhe | ca. km | Abfahrten |
|---|---|---|---|---|---|---|
| ski-grindelwald-2021-12-11.gpx | tracks/alison/3_gpx/alpski/6370875697.Grindlewald_nice_for_a_change.gpx | Grindelwald/First | 11:57–15:05 | 1642–2478 m | 33 | ~10 |
| ski-verbier-2021-04-10.gpx | tracks/alison/3_gpx/alpski/5101784688.Resort_chill_day.gpx | Verbier (bis Mont Fort) | 08:56–13:03 | 1519–3268 m | 32 | ~7 |
| ski-verbier-2020-11-28-mit-gps-ausreisser.gpx | tracks/tim/3_gpx/alpski/1606551531.Verbier_mask_skiing.gpx | Verbier | 08:18–10:55 | 2180–2736 m | 34 | ~14 |

Jeder Punkt hat `ele` und `time`, meist 1 Punkt pro Sekunde, ein Track-Segment,
Lift- und Abfahrtsabschnitte enthalten.

Besonderheiten zum Testen:
- Verbier 2021-04-10 hat eine Lücke von 54 min (Mittagspause, Uhr pausiert).
- Verbier 2020-11-28 hat einen GPS-Sprung (rechnerisch 1305 km/h): gut, um den Ausreißer-Filter fürs Höchsttempo zu testen.
- Grindelwald: plausibles Höchsttempo ca. 76 km/h ohne Filter.
