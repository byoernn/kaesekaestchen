# Hinweise für Claude

- Spiel: `docs/spiel.md`. Architektur: `docs/architektur.md`. Offene Punkte: `docs/README.md`.
- Kern, Anmeldung und Protokoll kommen aus `byoernn/truegames-core`. Spielregeln gehören nie in den Kern.
- Committen, pushen und Cloudflare ändern nur auf ausdrückliche Anweisung des Inhabers. Geheimnisse nie ins Repo.
- Workers Builds deployt jeden Push auf `main` nach `kaesekaestchen.byoernn.workers.dev`: Vor jedem Push müssen alle Tests grün sein. Online-Partien laufen über `src/worker.js`, die Lobby steht in `src/ui/app.js`. Vor Änderungen an der KI `npm run strength` laufen lassen (je Stufe ≥ 70 %).
- `npm start` startet den Entwicklungs-Server mit Online-Teil in Miniflare (`OFFLINE=1` schaltet ihn ab).
- Tests: `npm test` und `npm run e2e` müssen vor jedem Commit grün sein.
- Versionen: `version.txt` und `CHANGELOG.md` anheben, die Action legt Tag und Release an (Schema `truegames-core/docs/versionen.md`). Keine Tags von Hand.
- Im Code steht kein sichtbarer Text: alles über `src/i18n/*.json`.
