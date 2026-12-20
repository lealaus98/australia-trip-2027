# Australia & Asia Trip Site · 2026/27

Eine statische, responsive Reise-Website für GitHub Pages.

## Enthalten
- Interaktive Leaflet/OpenStreetMap-Karte
- Flug-, Roadtrip- und Ferry-Linien
- Klickbare Stops mit Hotelinfos und Links
- Chronologische Timeline
- Hotel-/Stay-Cards
- Automatischer Countdown bzw. Trip-Day-Status
- Wombat Counter 🐾
- Keine Build-Tools und keine API-Keys nötig

## Dateien
- `index.html` – Seitenstruktur
- `styles.css` – komplettes Design
- `data.js` – Reisedaten, Hotels, Koordinaten und Routen
- `app.js` – Karte, Timeline und dynamische Funktionen

## Lokal öffnen
Einfach `index.html` im Browser öffnen. Für zuverlässigeres lokales Testen kann ein kleiner lokaler Webserver verwendet werden, z. B. in VS Code mit Live Server.

## GitHub Pages veröffentlichen
1. Neues GitHub-Repository anlegen, z. B. `australia-2027`.
2. Diese vier Dateien in das Repository hochladen.
3. GitHub → **Settings** → **Pages**.
4. Unter **Build and deployment** `Deploy from a branch` wählen.
5. Branch `main`, Ordner `/ (root)` auswählen und speichern.
6. Nach dem Deployment ist die Seite über die von GitHub angezeigte Pages-URL erreichbar.

## Änderungen an der Reise
Fast alle Inhalte können in `data.js` angepasst werden. Hotelname, Datum, Link und Koordinaten sind dort zentral hinterlegt.

## Hinweise
- Die Roadtrip-Linien sind aktuell **schematisch** zwischen den Stops. Sie folgen nicht exakt den Straßen.
- Istanbul hat absichtlich noch kein Hotel.
- TK55 ist als **Singapore → Istanbul** hinterlegt.
- Der Vibe-Hotel-Adelaide-Link verwendet die allgemeine Hotel-Seite ohne die alten falschen Datumsparameter.
- OpenStreetMap-Tiles werden extern geladen; für die Karte ist daher Internetzugang nötig.
