# Hinweise für Claude

- Antworte auf Deutsch.
- Doku nach arc42 auf Deutsch, Schreibregeln in `truegames-core/docs/schreibregeln.md`. Spiel: `docs/spiel.md`. Architektur: `docs/architektur.md`.
- Kern, Anmeldung und Protokoll kommen aus `byoernn/truegames-core`. Spielregeln gehören nie in den Kern.
- Committen, pushen und Cloudflare ändern nur auf ausdrückliche Anweisung des Inhabers. Geheimnisse nie ins Repo.
- Status: M2 fertig (Kern mit `LocalRoom`, Plugin in `src/plugin`, KI Stufe 1 und 2 in `src/ai`). Nächster Schritt M3: KI-Stufen 3 und 4 mit Stärketests.
- Tests: `npm test` und `npm run e2e` müssen vor jedem Commit grün sein.
- Versionen: `version.txt` und `CHANGELOG.md` anheben, die Action legt Tag und Release an (Schema `truegames-core/docs/versionen.md`). Keine Tags von Hand.
- Im Code steht kein sichtbarer Text: alles über `src/i18n/*.json`.
