# Hinweise für Claude

- Antworte auf Deutsch.
- Doku nach arc42 auf Deutsch, Schreibregeln in `truegames-core/docs/schreibregeln.md`. Spiel: `docs/spiel.md`. Architektur: `docs/architektur.md`.
- Kern, Anmeldung und Protokoll kommen aus `byoernn/truegames-core`. Spielregeln gehören nie in den Kern.
- Committen, pushen und Cloudflare ändern nur auf ausdrückliche Anweisung des Inhabers. Geheimnisse nie ins Repo.
- Status: M3a im Spiel fertig (Version 0.6.0, Kern v0.4.1); Anmeldung aktiv seit 0.6.1 (Bindung an truegames-id): Online-Partien über `src/worker.js`, Lobby in `src/ui/app.js`. Workers Builds deployt jeden Push auf `main` nach `kaesekaestchen.byoernn.workers.dev`: Vor jedem Push müssen alle Tests grün sein. Vor Änderungen an der KI `npm run strength` laufen lassen (je Stufe ≥ 70 %).
- `npm start` startet den Entwicklungs-Server mit Online-Teil in Miniflare (`OFFLINE=1` schaltet ihn ab).
- Tests: `npm test` und `npm run e2e` müssen vor jedem Commit grün sein.
- Versionen: `version.txt` und `CHANGELOG.md` anheben, die Action legt Tag und Release an (Schema `truegames-core/docs/versionen.md`). Keine Tags von Hand.
- Im Code steht kein sichtbarer Text: alles über `src/i18n/*.json`.
